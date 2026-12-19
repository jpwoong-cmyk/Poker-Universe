/* Shared, server-authoritative room transport. Game engines remain separate. */
import {request,poll,roomUrl} from "./pu-api.js";
const liveTransport={
  async listWaiting({gameId}){const {rooms}=await request("rooms");return gameId?rooms.filter(r=>r.game_id===gameId):rooms;},
  listGames:async()=> (await request("rooms")).games,
  createRoom:({gameId,name,capacity,bankerRounds})=>request("room_create",{game_id:gameId,name,capacity,...(bankerRounds!==undefined?{banker_rounds:bankerRounds}:{})}),
  joinRoom:({roomId})=>request("room_join",{room_id:roomId}),
  leaveRoom:({roomId})=>request("room_leave",{room_id:roomId}),
  room:({roomId})=>request("room_sync",{room_id:roomId}),
  ready:({roomId,ready})=>request("room_ready",{room_id:roomId,ready}),
  invite:({roomId})=>request("room_invite",{room_id:roomId}),
  watchRoom:({roomId,onChange,onError})=>poll(async()=>onChange(await request("room_sync",{room_id:roomId})),onError||(()=>{}),8000)
};
export function createMultiplayerClient({transport=null}={}){
  const call=(method,args)=>{if(!transport||typeof transport[method]!=="function")throw new Error("Online matchmaking is not connected.");return transport[method](args);};
  return Object.freeze({configured:Boolean(transport),
    listWaiting:(gameId=null)=>call("listWaiting",{gameId}),
    listGames:()=>call("listGames",{}),
    createRoom:(gameId,{name,capacity,bankerRounds}={})=>call("createRoom",{gameId,name,capacity,bankerRounds}),
    joinRoom:roomId=>call("joinRoom",{roomId}),
    leaveRoom:roomId=>call("leaveRoom",{roomId}),
    room:roomId=>call("room",{roomId}),
    ready:(roomId,ready)=>call("ready",{roomId,ready}),
    invite:roomId=>call("invite",{roomId}),
    watchRoom:(roomId,onChange,onError)=>call("watchRoom",{roomId,onChange,onError}),
    lobbyUrl:(gameId)=>roomUrl({game:gameId})
  });
}
export const multiplayer=createMultiplayerClient({transport:liveTransport});
