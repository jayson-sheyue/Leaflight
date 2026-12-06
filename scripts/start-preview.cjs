// Keep local acceptance data separate from an installed Leaflight release.
const {spawn}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const env={...process.env,LEAFLIGHT_LOCAL_PREVIEW:'1',NODE_ENV:'development'};
delete env.ELECTRON_RUN_AS_NODE;
delete env.LEAFLIGHT_TEST_DATA;
delete env.LEAFLIGHT_DEV_URL;
const child=spawn(require('electron'),[root],{cwd:root,env,stdio:'inherit'});
child.on('error',error=>{console.error('Could not start the local preview:',error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
process.on('SIGINT',()=>child.kill('SIGINT'));
