const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function response(status, body) {
  return new Response(JSON.stringify(body), { status, headers });
}
function ema(values, period) {
  const k = 2 / (period + 1);
  let v = values.slice(0, period).reduce((a,b)=>a+b,0)/period;
  for (const x of values.slice(period)) v = x*k + v*(1-k);
  return v;
}
function rsi(values, period=14) {
  let gains=0, losses=0;
  for(let i=values.length-period;i<values.length;i++){const d=values[i]-values[i-1];if(d>=0)gains+=d;else losses-=d;}
  if(losses===0) return 100;
  return 100-(100/(1+(gains/period)/(losses/period)));
}
function atr(high, low, close, period=14) {
  const tr=[];
  for(let i=1;i<close.length;i++) tr.push(Math.max(high[i]-low[i],Math.abs(high[i]-close[i-1]),Math.abs(low[i]-close[i-1])));
  return tr.slice(-period).reduce((a,b)=>a+b,0)/Math.min(period,tr.length);
}
async function getCandles(interval) {
  const range = interval==="1d" ? "6mo" : "1mo";
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/XAUUSD=X?range=${range}&interval=${interval}`;
  const r=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 SERAPH-AI/1.0"}});
  if(!r.ok) throw new Error("Market data provider returned "+r.status);
  const j=await r.json(), result=j.chart?.result?.[0];
  if(!result) throw new Error("No XAUUSD market data returned");
  const q=result.indicators.quote[0], rows=[];
  for(let i=0;i<q.close.length;i++) if(q.close[i]!=null&&q.high[i]!=null&&q.low[i]!=null) rows.push({close:q.close[i],high:q.high[i],low:q.low[i]});
  if(rows.length<55) throw new Error("Not enough candles to calculate indicators");
  return {rows,price:rows.at(-1).close,symbol:result.meta.symbol};
}
export default async (req) => {
  if(req.method!=="POST") return response(405,{error:"Use POST"});
  const key=process.env.GROQ_API_KEY;
  if(!key) return response(500,{error:"Missing GROQ_API_KEY in Netlify environment variables"});
  let body={}; try{body=await req.json();}catch{return response(400,{error:"Invalid JSON"});}
  const interval=["15m","60m","1d"].includes(body.timeframe)?body.timeframe:"60m";
  const risk=["Conservative","Balanced","Aggressive"].includes(body.risk)?body.risk:"Balanced";
  try {
    const {rows,price,symbol}=await getCandles(interval);
    const closes=rows.map(x=>x.close), highs=rows.map(x=>x.high), lows=rows.map(x=>x.low);
    const e20=ema(closes,20),e50=ema(closes,50),e12=ema(closes,12),e26=ema(closes,26);
    const macd=e12-e26, rv=rsi(closes), av=atr(highs,lows,closes);
    const snapshot={symbol,price,ema20:e20,ema50:e50,rsi14:rv,macd,atr14:av,lastCandles:rows.slice(-12)};
    const prompt=`You are a cautious market analyst. Analyze the supplied XAUUSD candle snapshot. Risk profile: ${risk}. Return ONLY valid JSON with keys bias (BUY, SELL, or WAIT), confidence (integer 0-100), horizon (short string), entry (string), stopLoss (string), takeProfit1 (string), takeProfit2 (string), reason (2-4 concise sentences), plan (3-5 concise sentences). Use current price ${price} as reference. If evidence conflicts or is weak, choose WAIT. For BUY/SELL, set levels using ATR ${av}; stop distance should be approximately 1 to 1.5 ATR and targets approximately 1 and 2 ATR in the signal direction. Do not promise profit. Data: ${JSON.stringify(snapshot)}`;
    const ai=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"Authorization":`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:"llama-3.3-70b-versatile",temperature:0.2,max_tokens:650,messages:[{role:"system",content:"Return strict JSON only. No markdown fences."},{role:"user",content:prompt}]})});
    if(!ai.ok){const detail=await ai.text();throw new Error("Groq API error "+ai.status+": "+detail.slice(0,220));}
    const aj=await ai.json(); let raw=aj.choices?.[0]?.message?.content||"";
    raw=raw.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"").trim();
    const signal=JSON.parse(raw);
    if(!["BUY","SELL","WAIT"].includes(signal.bias)) throw new Error("AI returned an invalid signal");
    signal.confidence=Math.max(0,Math.min(100,Number(signal.confidence)||0));
    return response(200,{symbol,price,updatedAt:new Date().toISOString(),candleCount:rows.length,indicators:{rsi:rv,ema20:e20,ema50:e50,macd},signal});
  } catch(e){return response(502,{error:e.message||"Unable to complete analysis"});}
};
export const config = { path: "/.netlify/functions/analyze" };
