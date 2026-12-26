import crypto from 'node:crypto';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_BYTES = 32 * 1024;

export function encodeWsFrame(payload, opcode = 0x1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
  const len = data.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, data]);
}

function encodeCloseFrame(code = 1000, reason = '') {
  const reasonBuf = Buffer.from(String(reason || '').slice(0, 100), 'utf8');
  const payload = Buffer.alloc(2 + reasonBuf.length);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  return encodeWsFrame(payload, 0x8);
}

/**
 * Minimal zero-dependency RFC 6455 WebSocket upgrade & framing helper over node:http.
 */
export function upgradeToWebSocket(req, socket, { onMessage, onClose, maxFrameBytes = MAX_FRAME_BYTES } = {}) {
  const key = req.headers['sec-websocket-key'];
  if (!key || typeof key !== 'string') {
    socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
    socket.destroy();
    return null;
  }

  const accept = crypto
    .createHash('sha1')
    .update(key.trim() + WS_GUID, 'utf8')
    .digest('base64');

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n')
  );

  let buffer = Buffer.alloc(0);
  let closed = false;

  const cleanupClose = () => {
    if (closed) return;
    closed = true;
    onClose?.();
  };

  const sendJson = (obj) => {
    if (closed || socket.destroyed) return;
    try {
      socket.write(encodeWsFrame(JSON.stringify(obj), 0x1));
    } catch {
      cleanupClose();
    }
  };

  const close = (code = 1000, reason = '') => {
    if (closed) return;
    closed = true;
    try {
      if (!socket.destroyed) {
        socket.write(encodeCloseFrame(code, reason));
        socket.end();
      }
    } catch {
      // Ignore socket errors during close
    }
    onClose?.();
  };

  socket.on('data', (chunk) => {
    if (closed) return;
    buffer = Buffer.concat([buffer, chunk]);

    while (buffer.length >= 2) {
      const byte0 = buffer[0];
      const byte1 = buffer[1];
      const opcode = byte0 & 0x0f;
      const masked = (byte1 & 0x80) !== 0;
      let payloadLen = byte1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        const bigLen = buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(maxFrameBytes)) {
          close(1009, 'Frame too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > maxFrameBytes) {
        close(1009, 'Frame too large');
        return;
      }

      const maskBytes = masked ? 4 : 0;
      if (buffer.length < offset + maskBytes + payloadLen) return;

      const maskKey = masked ? buffer.subarray(offset, offset + 4) : null;
      offset += maskBytes;
      const rawPayload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
      buffer = buffer.subarray(offset + payloadLen);

      if (masked && maskKey) {
        for (let i = 0; i < rawPayload.length; i += 1) {
          rawPayload[i] ^= maskKey[i & 3];
        }
      }

      if (opcode === 0x8) {
        // Client Close
        close(1000, 'bye');
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        if (!socket.destroyed) socket.write(encodeWsFrame(rawPayload, 0xa));
        continue;
      }
      if (opcode === 0xa) {
        continue;
      }
      if (opcode === 0x1 || opcode === 0x2) {
        onMessage?.(rawPayload.toString('utf8'));
      }
    }
  });

  socket.on('close', cleanupClose);
  socket.on('end', cleanupClose);
  socket.on('error', cleanupClose);

  return { sendJson, close, isClosed: () => closed };
}
