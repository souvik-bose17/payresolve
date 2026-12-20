/* "Get help": a few questions, then a refund date, next steps and a message to send.
   The dates come from engine.js, so this page and the support desk always agree. */
const APPS={
 phonepe:{n:'PhonePe',d:'Payments',own:1,s:{person:['Sending money to a person','transfer'],shop:['Paying a shop','merchant'],bill:['Recharge or bill','merchant']}},
 yono:{n:'YONO SBI',d:'Banking',own:1,bank:'SBI',s:{person:['UPI payment to a person','transfer'],imps:['IMPS bank transfer','transfer'],shop:['UPI payment to a shop or website','merchant']}},
 zomato:{n:'Zomato',d:'Food',s:{food:['Food delivery','merchant'],dining:['Restaurant bill','merchant']}},
 zepto:{n:'Zepto',d:'Groceries',s:{grocery:['Grocery order','merchant'],other:['Something else in the app','merchant']}},
 irctc:{n:'IRCTC',d:'Train tickets',s:{ticket:['Train ticket','merchant'],tatkal:['Tatkal ticket','merchant']}},
 other:{n:'Another app',d:'Any UPI payment',own:1,s:{person:['Sending money to a person','transfer'],shop:['Paying in a shop','merchant'],online:['Paying on a website or app','merchant']}}};
const svcOf=v=>{const[a,b]=String(v).split('|');return APPS[a]?.s[b]?{app:a,key:b,n:APPS[a].n,label:APPS[a].s[b][0],kind:APPS[a].s[b][1]}:null};
const GUIDE=(()=>{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),DAY=PR.DAY,today=()=>PR.dayOf(Date.now());
const NPCI='https://npci.org.in/what-we-do/upi/dispute-redressal-mechanism',CMS='https://cms.rbi.org.in';
const a=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`,days=n=>n+' day'+(n===1?'':'s');
let A={},step=0,sim=null,note='';
const blank=()=>({app:null,svc:null,prob:null,day:null,amt:null});A=blank();
const app=()=>APPS[A.app],svc=()=>svcOf(A.app+'|'+A.svc),isT=()=>svc().kind==='transfer';
const thing=()=>A.app==='irctc'?'ticket':'order';
const probs=()=>({
 failed:['Money left my account, but the payment failed',isT()?'The other person didn’t get it.':`The payment shows as failed, and there is no ${['zomato','zepto','irctc'].includes(A.app)?thing():'confirmation'}.`],
 pending:['It says pending or processing','I don’t know if the money has gone.'],
 safe:['The payment failed, and no money left','I want to know if I can try again.'],
 ...(isT()?{wrong:['I sent money to the wrong person','The payment itself worked.']}:{order:[`The payment worked, but my ${['zomato','zepto','irctc'].includes(A.app)?thing():'purchase'} went wrong`,A.app==='irctc'?'No ticket, a cancellation or a missing refund.':'Missing, late, cancelled or not as expected.']}),
 twice:['I paid twice','Two payments for the same thing.'],
 fraud:['I didn’t make this payment','Someone may have used my account or tricked me.']});
const needs=p=>['failed','pending'].includes(p);
const Q=['Which app did you use?','What were you paying for?','What went wrong?','When was it, and how much?'];
const TITLES=['App','Paid for','Problem','Date and amount','Your answer'];
const card=(k,t,d)=>`<button class="op" data-k="${k}"><b>${t}</b><span>${d}</span></button>`;
function nav(){const v=[app()?.n,A.svc&&svc().label,A.prob&&probs()[A.prob][0],A.day!=null&&needs(A.prob)?`${PR.rs(A.amt)} on ${PR.fmt(A.day,false)}`:step===4?'Not needed':null];
 $('gnav').innerHTML=TITLES.map((t,i)=>{const can=i<step&&!(i===3&&!needs(A.prob));return`<li class="${i===step?'now':i<step?'ok':''}" ${i===step?'aria-current="step"':''}>${can?`<button data-go="${i}" aria-label="Change ${t.toLowerCase()}: ${esc(v[i])}">`:'<div>'}<b>${t}</b><span>${i<step?esc(v[i]):i===step&&i<4?'Choosing now':'&nbsp;'}</span>${can?'</button>':'</div>'}</li>`}).join('')}
function render(focus){nav();const b=$('gbody');
 if(step===0)b.innerHTML=head()+`<div class="ops">${Object.entries(APPS).map(([k,x])=>card(k,x.n,x.d)).join('')}</div>`;
 if(step===1)b.innerHTML=head()+`<div class="ops">${Object.entries(app().s).map(([k,x])=>card(k,x[0],x[1]==='transfer'?'Goes to a person’s account':'Goes to a business')).join('')}</div>`+back();
 if(step===2)b.innerHTML=head()+`<div class="ops two">${Object.entries(probs()).map(([k,x])=>card(k,x[0],x[1])).join('')}</div>`+back();
 if(step===3){const T=today(),d=A.day??T-1;b.innerHTML=head()+`<form id="gform" novalidate><div class="two-in"><label for="gday">Payment date<input id="gday" type="date" value="${iso(d)}" min="${iso(T-365)}" max="${iso(T)}" required></label><label for="gamt">Amount (₹)<input id="gamt" type="number" inputmode="decimal" min="1" max="500000" step="0.01" value="${A.amt??''}" placeholder="450" required></label></div><div class="qk" aria-label="Quick dates">${[['Today',0],['Yesterday',1],['3 days ago',3],['A week ago',7]].map(x=>`<button type="button" data-ago="${x[1]}">${x[0]}</button>`).join('')}</div><p class="err" id="gerr" role="alert"></p><button class="go">Show my answer</button></form>`+back()}
 if(step===4)b.innerHTML=answer();
 placeMail();
 $('gnote').hidden=step===4;document.dispatchEvent(new CustomEvent('guide:step',{detail:step}));
 if(focus){const h=b.querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true});const y=$('gcard').getBoundingClientRect().top;if(y<70||y>innerHeight*.5)scrollBy({top:y-84,behavior:'instant'})}}
const head=()=>`<h2>${Q[step]}</h2>`,back=()=>`<button class="bk" data-go="${step-1}">← Back</button>`;
const iso=d=>new Date(d*DAY).toISOString().slice(0,10);
/* ---------- the answer ---------- */
const due=()=>A.day+(isT()?1:5),late=()=>Math.max(0,today()-due());
const what=()=>`${svc().label.charAt(0).toLowerCase()+svc().label.slice(1)}${A.app==='other'?'':` on ${app().n}`}`.replace(/^uPI/,'UPI').replace(/^iMPS/,'IMPS').replace(/^tatkal/,'Tatkal');
const rail=()=>A.svc==='imps'?'IMPS':'UPI';
function message(){const id=`Transaction ID (UTR): [add it here]`,r=PR.rs(A.amt),d=PR.fmt(A.day),u=PR.fmt(due());
 if(A.prob==='pending')return`Hello,\n\nMy ${rail()} payment of ${r} on ${d} (${what()}) is still pending.\n${id}\n\nPlease tell me if it succeeded or failed. If it failed and the money left my account, ${late()?`it was due back by ${u} under RBI’s rule on failed payments.`:`please return it by ${u}, as RBI’s rule on failed payments requires.`}\n\nPlease share a complaint number.`;
 return`Hello,\n\nMy ${rail()} payment of ${r} on ${d} (${what()}) failed, but the money left my account.\n${id}\n\n${late()?`Under RBI’s rule on failed payments, it was due back by ${u}. It is now ${days(late())} late. Please return the money with the ₹100-a-day compensation, which is ${PR.rs(late()*100)} so far.`:`Please return it by ${u}, as RBI’s rule on failed payments requires.`}\n\nPlease share a complaint number.`}
function routes(){const L=late(),imps=A.svc==='imps',x=app(),R=[];
 if(['zomato','zepto','irctc'].includes(A.app))R.push(['Check '+x.n,A.app==='irctc'?'Look in your booked tickets and failed transactions. The ticket may have gone through.':'Look at your orders. The order may have gone through late.']);
 else R.push(['Check your bank statement','Make sure the money left and hasn’t already come back.']);
 if(imps)R.push(['Complain to SBI','In YONO or at your branch. Ask for a complaint number.']);
 else{R.push([x.own&&A.app!=='other'?`Report it in ${x.n}`:'Report it in the UPI app you paid with','Open the payment in your history and raise a complaint. Keep the complaint number.']);
  R.push([`Ask your bank${x.bank?' ('+x.bank+')':''}`,`Do this if ${L?'the app doesn’t solve it':`the money isn’t back by ${PR.fmt(due(),false)}`}. Give them the same complaint number.`]);
  R.push(['Complain to NPCI',`NPCI runs UPI. Use its ${a(NPCI,'UPI complaint page')}.`])}
 R.push(['Go to the RBI Ombudsman',`If the bank hasn’t replied within 30 days, or you disagree with its reply, use ${a(CMS,'cms.rbi.org.in')}. It’s free. Do it within 90 days.`]);
 return`<ol class="rt">${R.map(r=>`<li><b>${r[0]}</b><p>${r[1]}</p></li>`).join('')}</ol>`}
const safeNote='<p class="warn"><b>Stay safe.</b> Nobody needs your UPI PIN, OTP or card details to give you a refund. You never enter a PIN to receive money.</p>';
const links=()=>`<div class="gl">${A.app!=='other'?a(`https://souvik-bose17.github.io/appkaise/#${{phonepe:'phonepe',yono:'yono',zomato:'zomato',zepto:'zepto',irctc:'irctc'}[A.app]}`,`See how ${app().n} works in AppKaise`):''}<button data-go="2">Choose another problem</button><button data-new>Start again</button></div>`;
const simple=(h,lead,steps,extra='')=>`<h2>${h}</h2><p class="lead">${lead}</p><h3 class="sh">What to do</h3><ol class="rt">${steps.map(r=>`<li><b>${r[0]}</b><p>${r[1]}</p></li>`).join('')}</ol>${extra}${safeNote}`;
function answer(){const x=app(),p=A.prob,n=x.n;
 if(p==='wrong')return simple('This isn’t a failed payment, so there’s no fixed refund date','The money reached someone. Getting it back usually depends on that person agreeing.',[['Act today',`Open the payment in ${A.app==='other'?'your UPI app':n} and report that it went to the wrong person.`],[`Tell your bank${x.bank?' ('+x.bank+')':''}`,'Ask it to contact the other person’s bank. Keep the complaint number.'],['If you know the person, ask them','Don’t share your PIN or scan a code to “receive” the money.']])+links();
 if(p==='fraud')return simple('Report it now. The first few hours matter most','The sooner it is reported, the better the chance of stopping the money.',[[`Call your bank${x.bank?' ('+x.bank+')':''}`,'Use the number on your card or the bank’s own website, not one from a search or a message. Ask it to block further payments.'],['Call 1930','This is the national cyber fraud helpline.'],['File a report',`Use ${a('https://cybercrime.gov.in','cybercrime.gov.in')} and save the reference.`]])+links();
 if(p==='order')return simple(`This one is for ${['other','phonepe','yono'].includes(A.app)?'the business you paid':n}`,'The payment worked, so the business has your money. RBI’s refund dates cover failed payments only. The business’s own refund policy applies here.',[A.app==='irctc'?['Check your transactions in IRCTC','If the ticket wasn’t booked, look for the refund there. If you cancelled, railway refund rules decide how much comes back.']:['Open the order and choose Help',['other','phonepe','yono'].includes(A.app)?'Contact the shop or website, and quote the payment ID.':`Report the problem in ${n}, with photos if they help.`],['Ask for the refund date','Keep the reply and any reference number.'],['If nobody helps',`Contact the National Consumer Helpline on 1915 or at ${a('https://consumerhelpline.gov.in','consumerhelpline.gov.in')}.`]])+links();
 if(p==='twice')return simple('First, check if both payments worked','Look at your bank statement, not only the app.',[['If one of them failed','Its money should come back by RBI’s date. Choose “Money left my account, but the payment failed” to see it.'],['If both worked',isT()?'Ask the person to send one back. There is no fixed refund date.':`Ask ${['other','phonepe','yono'].includes(A.app)?'the business':n} to return one. Its own refund policy applies.`]],'<div class="gl" style="margin-top:0"><button class="go" data-prob="failed">One of them failed</button></div>')+links();
 if(p==='safe'){start('safe');return`<h2>You can try again</h2><p class="lead">Check your bank statement first. If no money left, nothing needs to come back.</p>${safeNote}${story()}${links()}`}
 start(p==='failed'?'debited':'unknown');const L=late(),D=due(),T=today(),P=p==='pending',span=Math.max(1,Math.max(D,T)-A.day),w=Math.min(100,(T-A.day)/span*100);
 const h=P?(L?'It has been pending too long. Ask for an answer now':'Wait, and don’t pay again yet'):L?`Your refund is ${days(L)} late, and you should get ${PR.rs(L*100)} extra`:D===T?`Your ${PR.rs(A.amt)} should be back today`:`Your ${PR.rs(A.amt)} should be back by ${PR.fmt(D)}`;
 const lead=P?`A pending payment can still go through. If it fails and the money has left your account, it ${L?'was due':'should be'} back by <b>${PR.fmt(D)}</b>.`:`RBI gives ${isT()?'one day for a payment to a person':'five days for a payment to a business'}. After that, the bank owes you ₹100 for each late day, without you having to claim it.`;
 return`<h2>${h}</h2><p class="lead">${lead}</p><div class="tm ${L?'late':''}" role="img" aria-label="Paid ${PR.fmt(A.day)}, due back by ${PR.fmt(D)}"><i style="width:${w}%"></i><span class="a">Paid ${PR.fmt(A.day,false)}</span><span class="z">${L?'Today':'Due back '+PR.fmt(D,false)}</span><span class="m" style="left:0">${L?'Was due back '+PR.fmt(D,false):D===T?'Due today':days(D-T)+' left'}</span></div>
 ${isT()||P?'':`<p class="small" style="margin-bottom:18px">If your UPI app shows this payment as <b>successful</b>, the business has the money. <button class="ln" data-prob="order">See what to do then</button></p>`}
 <div class="ans"><div><h3 class="sh">What to do, in order</h3>${routes()}</div><div><h3 class="sh">A message you can send</h3><pre id="gmsg" tabindex="0">${esc(message())}</pre><button id="gcopy">Copy message</button><span class="small" id="gcopied" role="status"></span><p class="small" style="margin-top:8px">Add your transaction ID after you paste it. Don’t type it here.</p>${safeNote}</div></div>
 <p class="small">Dates follow ${a(RBI,'RBI’s rule on failed payments')}, counted from the payment date in India. ${rail()==='UPI'&&!x.own?'They are for UPI. If you paid by card or net banking, ask your bank.':''}</p><div id="mslot"></div>${story()}${links()}`}
/* ---------- day by day, using the same engine as the support desk ---------- */
/* ---------- a real demo email, sent by the helper in email-helper/worker.js ---------- */
let widget=null,token='';
const mailForm=()=>typeof MAIL==='undefined'||!MAIL.url||!MAIL.siteKey?'':`<section class="me" aria-labelledby="meh"><h3 id="meh">Get a real email from PayResolve</h3><p>See what a customer receives after a failed payment. It’s a fixed ₹450 example, clearly marked as a demo.</p><button id="meopen">Email me an example</button>
 <form id="meform" hidden novalidate><label for="meto">Your email address<input id="meto" type="email" autocomplete="email" maxlength="254" required></label><label class="ck"><input id="meok" type="checkbox"> This is my own address</label><div id="mets"></div><button class="go" id="mego">Send the demo email</button><p class="small">One email a day. The address is used only to send this example. Brevo delivers it and keeps a delivery record. Cloudflare checks that you’re human.</p></form><p id="mest" role="status"></p></section>`;
/* The box sits in the answer when there is one, and under the questions before that. It is left out of the fraud advice. */
function placeMail(){document.querySelector('.me')?.remove();token='';if(step===4&&A.prob==='fraud')return;const h=mailForm();if($('mslot'))$('mslot').innerHTML=h;else $('gcard').insertAdjacentHTML('afterend',h)}
const loadCheck=()=>window.turnstile?Promise.resolve():new Promise((ok,no)=>{const x=document.createElement('script');x.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';x.onload=ok;x.onerror=()=>{x.remove();no()};document.head.append(x)});
async function openMail(){if(!$('meform')?.hidden)return;$('meopen').hidden=true;$('meform').hidden=false;$('meto').focus();token='';try{await loadCheck();if(!$('mets'))return;widget=turnstile.render('#mets',{sitekey:MAIL.siteKey,callback:t=>{token=t},'expired-callback':()=>{token=''},'error-callback':()=>{token='';$('mest').textContent='The human check couldn’t load. Turn off any ad blocker for this page and try again.'}})}catch{$('mest').textContent='The human check couldn’t load. Turn off any ad blocker for this page and try again.'}}
async function sendMail(){const st=$('mest'),to=$('meto').value.trim();if(!$('meto').checkValidity()||!to){st.textContent='Enter a valid email address.';$('meto').focus();return}if(!$('meok').checked){st.textContent='Please confirm that this is your own address.';$('meok').focus();return}if(!token){st.textContent='Please complete the human check first.';return}
 $('mego').disabled=true;st.textContent='Sending…';let m='The email couldn’t be sent. Please try again later.',ok=false;try{const r=await fetch(MAIL.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:to,token})}),j=await r.json();m=j.message||m;ok=r.ok}catch{}
 if(!$('mest'))return;$('mest').textContent=m;token='';if(ok)$('meform').hidden=true;else{$('mego').disabled=false;try{turnstile.reset(widget)}catch{}}}
let simKey='';
function start(k){const day=needs(A.prob)?A.day:today(),amt=A.amt??499,key=[A.app,A.svc,A.prob,day,amt].join();if(key===simKey&&sim)return;simKey=key;const ago=today()-day,now=Date.now(),s=PR.fresh(now-ago*DAY);const c=PR.scene(s,k,amt,svc().kind);c.app=A.app+'|'+A.svc;if(ago)PR.advance(s,ago*DAY);sim={s,c,k};note=''}
function story(){return`<section class="story" aria-labelledby="sth"><h3 id="sth" style="font-size:24px">See what happens behind the scenes</h3><p class="small">A practice run with made-up emails and tickets. It shows a support team using PayResolve, not ${A.app==='other'?'any app’s':app().n+'’s'} real system.</p><div id="stb">${storyBody()}</div></section>`}
function storyBody(){const{s,c}=sim,T=PR.dayOf(s.now),open=PR.open(c),o=PR.owed(c,T),L=PR.late(c,T);
 const acts=!open?'':c.status==='Checking'?`<button data-sim="yes">Bank: money was taken</button><button data-sim="no">Bank: money wasn’t taken</button><button data-sim="paid">Payment goes through</button>`:`<button data-sim="ref">Refund arrives</button>`;
 const jira=c.jira?`Issue ${c.jira} raised, because the deadline came and the case was still open`:open?`Nothing yet. An issue is raised on ${PR.fmt(c.due,false)} if the case is still open`:'Not needed';
 return`<div class="sc"><b>${PR.fmt(T)}</b>${open?'<button class="go" data-sim="day">Next day →</button>':''}${acts}<button data-sim="again">Replay</button></div><p role="status" class="sn">${note||(open?'Press “Next day” to move time forward.':'This case is closed.')}</p>
 <div class="two-v"><div><h4>What the customer sees</h4><div class="ml">${c.mail.length?[...c.mail].reverse().map(m=>`<div class="ms2"><time>${PR.fmt(PR.dayOf(m.at),false)}</time><b>${esc(m.t)}</b><p>${esc(m.b)}</p></div>`).join(''):'<p>No email yet.</p>'}</div></div>
 <div><h4>What the support team sees</h4><dl class="bs"><dt>Case</dt><dd>${c.status==='Resolved'?'Closed: '+c.result.toLowerCase():c.status}${open&&L?`, ${days(L)} late`:''}</dd><dt>Compensation</dt><dd>${o?PR.rs(o)+' owed to the customer':'None'}</dd><dt>HubSpot</dt><dd>Ticket ${c.ticket} ${c.ticketOpen?'open':'closed'}</dd><dt>Jira</dt><dd>${jira}</dd></dl><button data-desk style="margin-top:14px">Open this case in the support desk</button></div></div>`}
function act(k){const{s,c}=sim;if(k==='again'){simKey='';start(sim.k);$('stb').innerHTML=storyBody();return}
 const before=c.jira;if(k==='day'){PR.advance(s,DAY);const T=PR.dayOf(s.now),L=PR.late(c,T);note=c.jira&&!before?`The deadline has come and the case is still open, so a manager gets a Jira issue.`:L?`The refund is ${days(L)} late. ₹100 is added for each late day${c.debited?'':' if the money was taken'}.`:`${days(c.due-T)} left until the deadline.`}
 else if(k==='ref'){PR.event(s,'g'+s.now+Math.random(),'refund.processed',{id:c.pay,amount:c.amount});PR.work(s);note='The money is back. The customer is told, and the ticket closes.'}
 else if(k==='yes'){PR.setDebited(s,c,true);PR.escalate(s);PR.work(s);note='The bank confirmed it. Now the customer gets a refund date.'}
 else if(k==='no'){PR.setDebited(s,c,false);PR.work(s);note='No money was taken, so the customer is told it’s safe to pay again.'}
 else if(k==='paid'){PR.event(s,'g'+s.now+Math.random(),'payment.captured',{id:c.pay,amount:c.amount});PR.work(s);note='The payment went through late, so the customer is told not to pay again.'}
 $('stb').innerHTML=storyBody();($('stb').querySelector(`[data-sim="${k}"]`)||$('stb').querySelector('[data-sim=again]')).focus({preventScroll:true})}
function go(n){if(step===4&&n<4)sim=null,simKey='';step=n;render(true)}
function pick(k){if(step===0){if(A.app!==k)A=blank();A.app=k}if(step===1){if(A.svc!==k){A.svc=k;A.prob=null}}if(step===2){A.prob=k;return go(needs(k)?3:4)}go(step+1)}
$('v-help').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.k)pick(d.k);else if(d.go)go(+d.go);else if(d.prob){A.prob=d.prob;go(needs(d.prob)&&A.day==null?3:4)}else if('new'in d){A=blank();go(0)}else if(d.sim)act(d.sim);
 else if('desk'in d)openInDesk(sim);else if(d.ago)$('gday').value=iso(today()-d.ago);
 else if(b.id==='meopen')openMail();else if(b.id==='gcopy'){const t=$('gmsg').textContent;let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{const r=document.createRange();r.selectNodeContents($('gmsg'));const x=getSelection();x.removeAllRanges();x.addRange(r);try{ok=document.execCommand('copy')}catch{}}$('gcopied').textContent=ok?' Copied':' Select the message and copy it'}});
$('v-help').addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='meform'){sendMail();return}const T=today(),d=Date.parse($('gday').value+'T00:00:00Z')/DAY,m=Math.round(+$('gamt').value*100)/100;
 const er=!Number.isInteger(d)?'Choose the payment date.':d>T?'The payment date can’t be in the future.':d<T-365?'Choose a date within the last year.':!(m>=1&&m<=500000)?'Enter an amount between ₹1 and ₹5,00,000.':'';$('gerr').textContent=er;if(er)return;A.day=d;A.amt=m;go(4)});
render();
/* Links such as #help/zomato/food/failed/2026-12-19/450 open the guide with those answers filled in. */
function open(k,s,p,d,m){if(!APPS[k])return false;A=blank();A.app=k;step=1;sim=null;simKey='';demoing=false;if(APPS[k].s[s]){A.svc=s;step=2;if(probs()[p]){A.prob=p;step=needs(p)?3:4;const day=Date.parse(d+'T00:00:00Z')/DAY,amt=Math.round(+m*100)/100,T=today();if(step===3&&Number.isInteger(day)&&day<=T&&day>=T-365){A.day=day;if(amt>=1&&amt<=500000){A.amt=amt;step=4}}}}render();return true}
let demoing=false;
return{open,
/* #email opens the guide with the email box ready to fill in. */
email(){if(!$('meform')){A=blank();step=0;render()}if(!$('meform'))return;const m=document.querySelector('.me'),y=m.getBoundingClientRect().top+scrollY-100;openMail();scrollTo({top:y,behavior:'instant'})},reset(){A=blank();step=0;sim=null;simKey='';demoing=false;render()},
/* Hand a chat over to the support desk as a practice case. */
desk(k,s,p,d,m){if(!open(k,s,p,d,m||'499')||step!==4||!sim)return false;sim.c.note=`From the chat. Customer says: ${probs()[p][0].charAt(0).toLowerCase()+probs()[p][0].slice(1)}.${m||!needs(p)?'':' Amount not given, so ₹499 is an example.'} Already told: the refund rule and next steps.`;openInDesk(sim);return true},
/* For the tour: show question n, filling any gaps with a ₹450 Zomato order. */
demo(n){const first=o=>Object.keys(o)[0];if(n>0&&!A.app){A.app='zomato';demoing=true}if(n>1&&!A.svc){A.svc=first(app().s);demoing=true}if(n>2&&!A.prob){A.prob='failed';demoing=true}if(n>3&&needs(A.prob)&&A.day==null){A.day=today()-1;A.amt=450;demoing=true}if(n===3&&!needs(A.prob))n=4;if(step===n&&$('gbody').children.length)return;step=n;render()},
toDeadline(){if(!sim)return;for(let i=0;i<9&&PR.open(sim.c)&&!sim.c.jira;i++)act('day')},
endDemo(){if(demoing){this.reset()}}}})();
