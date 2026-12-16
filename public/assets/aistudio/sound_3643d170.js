let audio,timer
export async function toggle(){
 if(audio){clearInterval(timer);await audio.close();audio=null;return false}
 const a=audio=new AudioContext()
 await a.resume()
 const amp=a.createGain()
 amp.gain.value=.36
 amp.connect(a.destination)
 const noise=a.createBuffer(1,a.sampleRate*.2,a.sampleRate)
 const samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 function note(t,f,end,d,v,type='sine'){
  const e=a.createGain()
  let src
  if(type==='noise'){
   src=a.createBufferSource();src.buffer=noise
   const filter=a.createBiquadFilter();filter.type='highpass';filter.frequency.value=f
   src.connect(filter);filter.connect(e)
  }else{
   src=a.createOscillator();src.type=type;src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(end,t+d*.75);src.connect(e)
  }
  e.gain.setValueAtTime(.0001,t);e.gain.linearRampToValueAtTime(v,t+.004);e.gain.exponentialRampToValueAtTime(.0001,t+d)
  e.connect(amp);src.start(t);src.stop(t+d)
 }
 let next=a.currentTime+.04,step=0
 function tick(){
  if(next<a.currentTime-.2)next=a.currentTime
  while(next<a.currentTime+.15){
   const i=step%16,t=next+(i%2?.019:0),root=[110,98,82.41,98][Math.floor(step/16)%4]
   if([0,6,9,14].includes(i)){note(t,138,34,.27,.86);note(t+.02,root/2,root/2,.53,.41,'triangle')}
   if(i===4||i===12){note(t,1200,0,.19,.4,'noise');note(t,195,133,.12,.28)}
   if(i%2===0||i===15)note(t,7400,0,.075,i%4?.19:.105,'noise')
   if(i===0||i===10)for(const k of [2,2.38,3,3.56])note(t,k*root,k*root,.98,.078,'triangle')
   step++;next+=60/88/4
  }
 }
 tick();timer=setInterval(tick,60);return true
}
