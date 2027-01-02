import {preview,dev} from 'astro'
await (process.argv[2]==='dev'?dev:preview)({server:{host:'127.0.0.1',port:Number(process.argv[3])}})
