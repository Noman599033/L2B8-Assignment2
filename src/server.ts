import { createServer } from 'http'

const server = createServer((req: any, res: any ) => {
    console.log(req)
});

server.listen(3000, () => {
    console.log('Server is running on http://localhost:3000');
});