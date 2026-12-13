import {mountConnection,openConnection} from './ai-selector.js';
mountConnection({helper:true});
if(new URL(location.href).searchParams.get('connection')==='1')openConnection();
