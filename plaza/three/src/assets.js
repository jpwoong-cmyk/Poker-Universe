// Keep retries local to static assets. Never repeat a session or wallet request.
export async function readAsset(file, bytes) {
 for (let attempt=0; attempt<2; attempt++) {
  const stop=new AbortController()
  const timer=setTimeout(()=>stop.abort(),12000)
  try {
   const res=await fetch('plaza/three/'+file,{signal:stop.signal,cache:attempt?'reload':'default'})
   if (!res.ok) throw Error('Missing '+file)
   const data=await res.arrayBuffer()
   if (data.byteLength!==bytes) throw Error('Incomplete '+file)
   return data
  } catch (err) {
   if (attempt) throw err
  } finally {clearTimeout(timer)}
  await new Promise(resolve=>setTimeout(resolve,350))
 }
}
