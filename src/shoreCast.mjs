import {progress} from './tides.mjs';

// Only start a cast that can finish before the walk home. The second
// attempt sometimes comes back empty, even with a nibble on the line.
export function shoreCast(elapsed,remaining,index,trip,held){
  const period=17+index*.8;
  const round=Math.floor(elapsed/period);
  const t=elapsed-round*period;
  if(elapsed<0||remaining+t<16.5)return null;
  const bite=5.4+((round*7+index*3+trip)%5)*.42;
  const caught=held<3&&(round+index+trip)%4!==1;
  const strike=progress(t,bite,bite+.32)-progress(t,bite+.36,bite+.72);
  const pull=progress(t,bite+.31,bite+1)-progress(t,11,11.8);
  const wind=progress(t,bite+.38,11.92);
  const tug=pull*(.65*Math.sin(t*7.7)+.35*Math.cos(t*12.3));
  const lift=progress(t,10.78,12.42);
  const swing=progress(t,12.4,13.98);
  const drop=progress(t,13.98,14.68);
  const reset=progress(t,14.68,15.9);
  return {round,t,caught,strike,pull,wind,tug,lift,swing,drop,reset,
    cast:progress(t,.48,1.54),release:progress(t,14.65,15.34)};
}
