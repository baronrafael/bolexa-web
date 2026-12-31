import { createPublicServer } from './http';

const port = Number(process.env['PORT'] ?? 4000);
createPublicServer().listen(port, '127.0.0.1', () => {
  console.log('Bolexa SSR en http://127.0.0.1:' + port);
});
