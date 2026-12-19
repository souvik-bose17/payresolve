/* PayResolve rules, running in the browser with simulated tools.
   Mirrors rules.py, cases.py and worker.py in the Python version.
   RBI circular DPSS.CO.PD No.629/02.01.014/2019-20: T is the payment's calendar date in India. */
const PR=(()=>{
const DAY=86400000,IST=19800000,ALLOWED={transfer:1,merchant:5},PER_DAY=100,MAX=6;
const dayOf=ms=>Math.floor((ms+IST)/DAY),startOf=d=>d*DAY-IST;
const fmt=(d,y=true)=>new Date(d*DAY).toLocaleDateString('en-GB',{day:'numeric',month:'short',...(y?{year:'numeric'}:{}),timeZone:'UTC'});
const rs=n=>'₹'+n.toLocaleString('en-IN');
const fresh=now=>({now,n:0,p:0,cases:[],events:[],seen:{},paid:{},down:{HubSpot:false,Brevo:false,Jira:false}});
const open=c=>c.status!=='Resolved';
const late=(c,today)=>Math.max(0,(c.settled??today)-c.due);
const owed=(c,today)=>!c.debited||c.result==='Paid late'?0:late(c,today)*PER_DAY;
const log=(s,c,msg,by='System')=>c.log.push({at:s.now,msg,by});
const queue=(s,c,kind)=>{if(!c.jobs.some(j=>j.kind===kind))c.jobs.push({kind,state:'Waiting',tries:0,at:s.now,detail:''})};
const bad=m=>{const e=Error(m);e.user=true;throw e};
function resolve(s,c,result,day,by){c.status='Resolved';c.result=result;c.settled=day;log(s,c,`Case resolved: ${result.toLowerCase()}.`,by);queue(s,c,'email_resolved');queue(s,c,'close_ticket')}
function setDebited(s,c,yes,by='Staff'){if(c.status!=='Checking')bad('The debit has already been checked for this case.');c.debited=yes;
 if(yes){c.status='Refund due';log(s,c,`Bank confirmed the customer was debited. Refund due by ${fmt(c.due)}.`,by);queue(s,c,'email_refund_due')}else resolve(s,c,'Not debited',null,by)}
function markReturned(s,c,day,by='Staff'){if(c.status!=='Refund due')bad('Only a case with a refund due can be marked as returned.');
 if(!Number.isInteger(day))bad('Choose the date the money was returned.');if(day<dayOf(c.paidAt))bad('The return date is before the payment date.');if(day>dayOf(s.now))bad('The return date is in the future.');
 resolve(s,c,'Money returned',day,by);const o=owed(c,day);if(o)log(s,c,`Returned ${late(c,day)} day${late(c,day)>1?'s':''} late. Compensation due: ${rs(o)}.`)}
/* One signed webhook. Returns a short outcome. */
function event(s,id,type,pay,signed=true){const out=o=>{s.events.unshift({at:s.now,type,pay:pay.id,out:o});s.events.length=Math.min(s.events.length,40);return o};
 if(!signed)return out('Rejected: the signature is wrong');if(s.seen[id])return out('Duplicate ignored');s.seen[id]=1;
 const c=s.cases.find(x=>x.pay===pay.id);
 if(type==='payment.failed'){if(s.paid[pay.id])return out('Ignored: payment already succeeded');if(c)return out('Ignored: case exists');
  const kind=ALLOWED[pay.kind]?pay.kind:'merchant',n={ref:'PR-'+String(++s.n).padStart(4,'0'),pay:pay.id,amount:pay.amount,kind,email:pay.email||'',why:pay.why||'No reason given',paidAt:pay.at,due:dayOf(pay.at)+ALLOWED[kind],status:'Checking',debited:null,result:null,settled:null,review:false,ticket:null,ticketOpen:false,jira:null,mail:[],log:[],jobs:[]};
  s.cases.unshift(n);log(s,n,`Payment failed: ${n.why}`);queue(s,n,'ticket');queue(s,n,'email_failed');if(pay.debit!=null)setDebited(s,n,pay.debit,'Simulated bank');escalate(s);return out('Case opened: '+n.ref)}
 if(type==='payment.captured'){s.paid[pay.id]=1;if(!c)return out('Ignored: no case');if(open(c)){resolve(s,c,'Paid late',null,'Razorpay');return out('Case resolved: '+c.ref)}
  if(c.result==='Money returned'){c.review=true;log(s,c,'Payment succeeded after the money was returned. A person must check for a double refund.','Razorpay');queue(s,c,'escalate');return out('Sent for review: '+c.ref)}return out('Ignored: case already resolved')}
 if(type==='refund.processed'){if(!c)return out('Ignored: no case');if(c.status!=='Refund due'||pay.amount!==c.amount){log(s,c,'Refund received, but the case was not waiting for this amount. No change made.','Razorpay');return out('Noted on '+c.ref)}
  markReturned(s,c,dayOf(s.now),'Razorpay');return out('Case resolved: '+c.ref)}return out('Ignored')}
function escalate(s){const t=dayOf(s.now);s.cases.forEach(c=>{if(open(c)&&c.due<=t&&!c.jobs.some(j=>j.kind==='escalate')){queue(s,c,'escalate');log(s,c,'Deadline reached. Sending the case to Jira.')}})}
function mailText(c,k){const a=rs(c.amount);if(k==='email_failed')return[`Your payment of ${a} didn’t go through`,`Your payment of ${a} failed. We’re checking whether the money left your account.\n\nYou don’t need to do anything. Your reference is ${c.ref}.`];
 if(k==='email_refund_due')return[`Your ${a} will be returned by ${fmt(c.due)}`,`Your payment of ${a} failed after the money left your account. It should be back by ${fmt(c.due)}.\n\nYour reference is ${c.ref}.`];
 const[h,t]={'Money returned':['has been returned',c.settled!=null?`Your ${a} was returned on ${fmt(c.settled)}.`:''],'Not debited':['wasn’t taken',`We checked your failed payment of ${a}. No money left your account, so it’s safe to try again.`],'Paid late':['payment went through',`Your payment of ${a} took longer than usual, but it has gone through. Please don’t pay again.`]}[c.result],o=c.settled!=null?owed(c,c.settled):0;
 return[`Your ${a} ${h}`,`${t}${o?` It was late, so you’re owed ${rs(o)} in compensation.`:''}\n\nYour reference is ${c.ref}.`]}
const TOOL=k=>k.startsWith('email')?'Brevo':k==='escalate'?'Jira':'HubSpot';
/* Do one task. Returns [state, detail] or throws 'down' to be retried. */
function run(s,c,k){const need=t=>{if(s.down[t])throw t+' isn’t responding'};
 if(k==='ticket'){need('HubSpot');c.ticket=String(40100+ ++s.p);c.ticketOpen=true;return['Done','Ticket '+c.ticket+' opened']}
 if(k==='close_ticket'){if(!c.ticket)throw'Waiting for the ticket to be created';need('HubSpot');c.ticketOpen=false;return['Done','Ticket closed']}
 if(k==='escalate'){if(!open(c)&&!c.review)return['Skipped','Case was resolved first'];need('Jira');c.jira='PAY-'+(200+ ++s.p);return['Done',c.jira+(c.review?' opened: possible double refund':' opened: refund deadline reached')]}
 if(!c.email)return['Skipped','No email address'];if(k!=='email_resolved'&&!open(c))return['Skipped','Case was resolved first'];if(k==='email_failed'&&c.status==='Refund due')return['Skipped','The refund email replaces it'];
 need('Brevo');const[t,b]=mailText(c,k);c.mail.push({at:s.now,t,b});return['Done','Sent: '+t]}
const gap=n=>Math.min(30*4**(n-1),21600)*1000;
function work(s){let did=0;for(;;){let best=null;s.cases.forEach(c=>c.jobs.forEach(j=>{if(j.state==='Waiting'&&j.at<=s.now&&(!best||j.at<best.j.at||(j.at===best.j.at&&c.ref<best.c.ref)))best={c,j}}));if(!best)return did;
 const{c,j}=best;j.tries++;did++;try{[j.state,j.detail]=run(s,c,j.kind)}catch(e){if(typeof e!=='string')throw e;j.detail=e;if(j.tries>=MAX){j.state='Failed';log(s,c,`Gave up on “${NAMES[j.kind]}” after ${j.tries} tries. Staff must retry it.`)}else j.at=s.now+gap(j.tries)}}}
/* Move the clock, stopping at each retry and each midnight in India on the way. */
function advance(s,ms){const end=s.now+ms;for(;;){escalate(s);work(s);let next=startOf(dayOf(s.now)+1);s.cases.forEach(c=>c.jobs.forEach(j=>{if(j.state==='Waiting'&&j.at>s.now)next=Math.min(next,j.at)}));if(next>end)break;s.now=next}s.now=end}
function retry(s,c,kind){const j=c.jobs.find(x=>x.kind===kind);if(j?.state!=='Failed')return;Object.assign(j,{state:'Waiting',tries:0,at:s.now});work(s)}
const NAMES={ticket:'Open a HubSpot ticket',close_ticket:'Close the HubSpot ticket',escalate:'Open a Jira issue',email_failed:'Email: payment failed',email_refund_due:'Email: refund date',email_resolved:'Email: final result'};
const pid=s=>'pay_demo'+String(1000+ ++s.p);let eid=0;const ev=()=>'evt_'+Date.now().toString(36)+(++eid);
const SCENES={
 debited:['Bank timed out, money was taken','Opens a case and sets the refund date.'],
 safe:['Wrong PIN, no money taken','Closes the case and says it is safe to pay again.'],
 unknown:['Bank isn’t responding, nobody knows yet','Stays in “Checking” until staff look at the bank’s answer.'],
 twice:['Razorpay sends the same event twice','The second copy is ignored.'],
 order:['“Succeeded” arrives before “failed”','No case is opened.'],
 paid:['Payment succeeds after failing','The customer is told not to pay again.'],
 double:['Payment succeeds after a refund','Flags a possible double refund for a person.'],
 fake:['A fake event with a wrong signature','It is rejected and nothing is saved.']};
function scene(s,k,amount,kind,ago=0,email){const p={id:pid(s),amount,kind,email:email??`customer${s.n+1}@example.com`,at:s.now-ago*DAY},f=(x={})=>event(s,ev(),'payment.failed',{...p,...x});
 if(k==='debited')f({why:'Bank timed out',debit:true});else if(k==='safe')f({why:'Wrong UPI PIN',debit:false});else if(k==='unknown')f({why:'Bank is not responding'});
 else if(k==='twice'){const id=ev(),q={...p,why:'Payment was cancelled'};event(s,id,'payment.failed',q);event(s,id,'payment.failed',q)}
 else if(k==='order'){event(s,ev(),'payment.captured',p);f({why:'Payment timed out'})}
 else if(k==='paid'){f({why:'Payment timed out'});work(s);event(s,ev(),'payment.captured',p)}
 else if(k==='double'){f({why:'Bank timed out',debit:true});work(s);event(s,ev(),'refund.processed',p);work(s);event(s,ev(),'payment.captured',p)}
 else if(k==='fake')event(s,ev(),'payment.failed',p,false);
 work(s);return s.cases.find(c=>c.pay===p.id)}
function seed(now){const s=fresh(now);const at=(d,fn)=>{s.now=now-d*DAY;fn()};
 at(6,()=>scene(s,'debited',5400,'merchant'));s.now=now-6*DAY;advance(s,2*DAY);{const c=s.cases.find(x=>x.ref==='PR-0001');event(s,ev(),'refund.processed',{id:c.pay,amount:c.amount});work(s)}
 scene(s,'debited',18000,'transfer');advance(s,2*DAY);scene(s,'debited',3250,'merchant');advance(s,DAY);scene(s,'paid',3299,'merchant');scene(s,'unknown',12400,'merchant');advance(s,DAY-2*3600000);
 scene(s,'safe',749,'merchant');s.now=now-3600000;scene(s,'debited',2499,'transfer');scene(s,'double',899,'merchant');advance(s,now-s.now);return s}
return{DAY,dayOf,startOf,fmt,rs,fresh,open,late,owed,setDebited,markReturned,event,escalate,work,advance,retry,scene,seed,SCENES,NAMES,TOOL,mailText,gap}})();
if(typeof module!=='undefined')module.exports=PR;
