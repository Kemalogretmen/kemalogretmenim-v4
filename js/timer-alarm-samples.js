(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TimerAlarmSamples=api;
})(typeof window==='object'?window:this,function(){
  'use strict';
  const sources={
    'sample-clock':'/assets/audio/microsammy-clock-alarm-8761.mp3',
    'sample-bedside':'/assets/audio/freesound_community-bedside-clock-alarm-95792.mp3',
    'sample-classic':'/assets/audio/freesound_community-alarm-clock-90867.mp3'
  };
  function create(context,fetchAudio){
    const buffers=new Map(),request=fetchAudio||((url)=>fetch(url));
    function load(voice){
      if(!sources[voice])return Promise.reject(new Error('Unknown alarm recording'));
      if(!buffers.has(voice)){
        const pending=request(sources[voice]).then(response=>{
          if(!response.ok)throw new Error('Alarm recording could not be loaded');
          return response.arrayBuffer();
        }).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{buffers.delete(voice);throw error;});
        buffers.set(voice,pending);
      }
      return buffers.get(voice);
    }
    function schedule(buffer,at,preview){
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;source.loop=!preview;gain.gain.value=.8;
      source.connect(gain);gain.connect(context.destination);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(Math.max(context.currentTime,at));
      if(preview)source.stop(Math.max(context.currentTime,at)+Math.min(4,buffer.duration));
      return [source];
    }
    return {load,schedule};
  }
  return {sources,has:voice=>Object.prototype.hasOwnProperty.call(sources,voice),create};
});
