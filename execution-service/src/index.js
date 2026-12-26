import { createExecutionGatewayServer } from './executionGateway.js';

const PORT = Number.parseInt(process.env.PORT || '4100', 10);
const SECRET = process.env.EXECUTION_GATEWAY_SECRET || '';

if (!SECRET || SECRET.length < 16) {
  console.error('[execution-service] FATAL: EXECUTION_GATEWAY_SECRET (min 16 chars) is required.');
  process.exit(1);
}

const { server } = createExecutionGatewayServer({
  gatewaySecret: SECRET,
  requireGvisor: process.env.REQUIRE_GVISOR === 'true' || process.env.NODE_ENV === 'production',
  nodeEnv: process.env.NODE_ENV || 'development',
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[simular-execution-service] listening on :${PORT} (REQUIRE_GVISOR=${process.env.REQUIRE_GVISOR === 'true' || process.env.NODE_ENV === 'production'})`);
});
