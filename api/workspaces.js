import { handleWorkspacesHttp } from '../server/http/workspacesHandler.js';

export default function handler(req, res) {
  return handleWorkspacesHttp(req, res);
}
