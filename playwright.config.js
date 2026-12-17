import {defineConfig} from '@playwright/test';
import {existsSync} from 'node:fs';

const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const launchOptions=existsSync(edge)?{executablePath:edge}:{};
export default defineConfig({
  testDir:'./tests/browser',
  workers:2,
  use:{baseURL:'http://127.0.0.1:4174',launchOptions,viewport:{width:639,height:669}},
  webServer:{command:'node server.mjs',url:'http://127.0.0.1:4174',env:{PORT:'4174',OPENAI_API_KEY:'',OPENAI_MODEL:''},reuseExistingServer:false},
});

