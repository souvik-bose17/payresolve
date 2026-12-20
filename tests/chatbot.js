/* Run: node tests/chatbot.js */
const fs=require('fs'),path=require('path'),D=path.join(__dirname,'..','docs');const mod={exports:{}};new Function('module',['info.js','brain.js'].map(f=>fs.readFileSync(path.join(D,f),'utf8')).join('\n'))(mod);const B=mod.exports;
const NOW=Date.parse('2026-12-20T07:00:00Z');let ok=0,bad=[];const strip=s=>(s||'').replace(/<[^>]+>/g,' ');
const talk=(msgs,site='payresolve')=>{const S=B.fresh(site);let r;for(const m of msgs)r=B.turn(S,m,NOW);return{S,r,txt:r.map(x=>strip(x.t)+(x.copy||'')).join(' ')}};
/* [messages, {slot checks}, text that must appear] */
const C=[
 [['I paid 450 on zomato yesterday and the payment failed but money was deducted'],{app:'zomato',prob:'failed',amt:450,day:'2026-12-19'},/back by 24 Dec 2026/],
 [['Zomato pe kal 450 rupaye diye, payment fail ho gaya par paisa kat gaya'],{app:'zomato',prob:'failed',amt:450,day:'2026-12-19'},/24 Dec 2026/],
 [['sent rs 2,000 to my friend on phonepe 3 days ago, it failed and money got debited'],{app:'phonepe',kind:'transfer',prob:'failed',amt:2000,day:'2026-12-17'},/2 days late.*₹200/],
 [['My gpay payment of ₹1,200 to a shop failed on 10 dec, money was cut'],{app:'other',name:'Google Pay',kind:'merchant',amt:1200,day:'2026-12-10'},/5 days late.*₹500/],
 [['irctc tatkal ticket 1850 rs payment failed today amount deducted'],{app:'irctc',amt:1850,day:'2026-12-20',prob:'failed'},/25 Dec 2026/],
 [['payment failed but no money left my account zepto'],{app:'zepto',prob:'safe'},/safe to try again/],
 [['paisa nahi kata but payment fail dikha raha hai zepto'],{app:'zepto',prob:'safe'},/safe to try/],
 [["money wasn't deducted but payment failed on swiggy"],{name:'Swiggy',prob:'safe'},/safe to try/],
 [['payment successful but zomato order cancelled'],{app:'zomato',prob:'order'},/own refund policy/],
 [['my zepto order had missing items'],{app:'zepto',prob:'order'},/Zepto/],
 [['I sent money to the wrong number on phonepe'],{prob:'wrong'},/isn’t a failed payment/],
 [['galat number pe paise bhej diye phonepe se'],{prob:'wrong'},/isn’t a failed payment/],
 [['someone scammed me and took 5000'],{prob:'fraud'},/1930/],
 [["I didn't make this payment of 999"],{prob:'fraud'},/1930/],
 [['I was charged twice on amazon'],{name:'Amazon',prob:'twice'},/bank statement/],
 [['do baar paise kat gaye zomato'],{prob:'twice'},/bank statement/],
 [['my payment is pending on paytm to a shop since 2 days 300 rupees'],{name:'Paytm',prob:'pending',day:'2026-12-18',amt:300},/don’t pay again/],
 [['My UPI payment failed'],{},/money leave/],
 [['My UPI payment failed','Yes, it left'],{prob:'failed'},/Which app/],
 [['My UPI payment failed','Yes, it left','PhonePe','A person','Yesterday','₹500'],{app:'phonepe',kind:'transfer',amt:500},/back today/],
 [['My UPI payment failed','No, it didn’t','Zomato'],{prob:'safe'},/safe to try/],
 [['money deducted but order not placed on zepto'],{},/payment history/],
 [['money deducted but order not placed on zepto','Failed','Yesterday','Skip this'],{prob:'failed'},/24 Dec 2026/],
 [['money deducted but order not placed on zepto','Successful'],{prob:'order'},/own refund policy/],
 [['money deducted but order not placed on zepto','I can’t tell','today','200'],{prob:'pending'},/don’t pay again/],
 [['refund not received from irctc'],{app:'irctc'},/payment history/],
 [['Check my refund date'],{},/Which app/],
 [['Check my refund date','Another UPI app','Money left, but the payment failed','A business','19/12/2026','1.5k'],{app:'other',amt:1500,day:'2026-12-19'},/24 Dec 2026/],
 [['Check my refund date','zomato','It’s pending','Monday','Skip this'],{day:'2026-12-14',amt:null},/19 Dec 2026/],
 [['zomato payment failed money deducted 450','I don’t remember'],{day:null},/Find the date/],
 [['zomato payment failed money deducted 450','25 dec 2026'],{},/future/],
 [['zomato payment failed money deducted 450 on 5 jan 2025'],{},/over a year/],
 [['paid 450 on zomato using phonepe yesterday failed and debited'],{app:'zomato',kind:'merchant'},/24 Dec/],
 [['I paid 450 on zomato yesterday, failed, money deducted','That’s not right','The amount','500'],{amt:500},/₹500/],
 [['I paid 450 on zomato yesterday, failed, money deducted','That’s not right','The date','2 days ago'],{day:'2026-12-18'},/23 Dec/],
 [['I paid 450 on zomato yesterday, failed, money deducted','Write the message'],{},/Transaction ID \(UTR\)/],
 [['I paid 450 on zomato yesterday, failed, money deducted','What do I do now?'],{},/NPCI/],
 [['I paid 450 on zomato yesterday, failed, money deducted','Talk to a person'],{},/Nobody is on duty/],
 [['Talk to a person'],{},/Nobody is on duty/],
 [['Check my refund date','what is utr'],{},/12-digit.*Which app/],
 [['How long do refunds take?'],{},/1 day/],[['how many days does a failed upi refund take'],{},/5 days/],[['kitne din me refund aata hai'],{},/5 days/],
 [['What if it’s late?'],{},/₹100 for each late day/],[['How do I complain?'],{},/Ombudsman/],[['should I share my otp to get refund'],{},/Never share/],
 [['do I need to enter upi pin to receive refund'],{},/Never share/],[['my credit card payment failed'],{},/UPI and IMPS/],
 [['are you a real person?'],{},/not a person/],[['what can you do'],{},/Work out when/],[['who built this'],{},/Souvik Bose/],[['is this official?'],{},/portfolio project/],
 [['What is PayResolve?'],{},/helps when a UPI/],[['What is AppKaise?'],{},/explains how/],[['what is this site'],{},/helps when a UPI/],[['do you store my data'],{},/stays in your browser/],
 [['How does Zomato work?'],{},/doesn’t cook/],[['zepto kaise kaam karta hai'],{},/small warehouses/],[['Teardown of PhonePe'],{},/pain point/],[['how does whatsapp work'],{},/over the internet/],
 [['I’m a product manager'],{},/nine apps/],[['Start the tour'],{},/Starting the tour/],[['where should i start'],{},/one-minute tour/],[['where can i put my email'],{},/Open the email form/],[['send me a real email'],{},/Open the email form/],[['email kahan dalna hai'],{},/Open the email form/],[['write an email to the bank'],{},/^(?!.*email form)/],
 [['hello'],{},/Hi!/],[['thanks'],{},/welcome/],[['what is the weather today'],{},/not sure I understood/],[['tell me a joke','who won the match'],{},/can’t answer/],
 [['my otp is 482913 refund chahiye'],{},/hidden that/],[['utr 612345678901 zomato'],{},/hidden that long/],
 [['My payment failed on PhonePe'],{app:'phonepe'},/money leave/],[['can you get my money back'],{},/can’t see your payment/],
 [['bhai mera paisa atak gaya hai phonepe pe'],{app:'phonepe',prob:'pending'},/person or a business/],
 [['flipkart order not delivered but payment done'],{name:'Flipkart',prob:'order'},/Flipkart/],
 [['payment declined but account debited ₹75 at kirana shop via bhim aaj'],{name:'BHIM',kind:'merchant',amt:75,prob:'failed'},/25 Dec/],
 [['<img src=x onerror=alert(1)> zomato'],{},/./]];
for(const[m,s,re]of C){const{S,txt}=talk(m);const q=S.slot,e=[];for(const k in s){const v=k==='day'&&q.day!=null?B.iso(q.day):q[k];if(v!==s[k])e.push(`${k}=${v} want ${s[k]}`)}if(!re.test(txt))e.push('text: '+txt.slice(0,170));if(/undefined|NaN|null/.test(txt))e.push('leak '+txt.slice(0,200));e.length?bad.push([m.join(' | '),e.join('; ')]):ok++}
const A=talk(['what is this site'],'appkaise');/explains how/.test(A.txt)?ok++:bad.push(['ak what',A.txt]);const M=B.mask('my pin is 4821 and card 4111 1111 1111 1111, paid ₹2,000 on 19/12/2026');/4821|4111/.test(M.out)||!/2,000/.test(M.out)||!/19\/12\/2026/.test(M.out)?bad.push(['mask',M.out]):ok++;
console.log(ok+' of '+(ok+bad.length)+' passed');bad.forEach(b=>console.log('✗',b[0],'\n   ',b[1]));

/* Second set. These were written after the rules; the first run scored 25 of 30. */
{const NOW=Date.parse('2026-12-20T07:00:00Z');const strip=s=>(s||'').replace(/<[^>]+>/g,' ');
const C=[
 ['Hey, I ordered food on Zomato last night, paid Rs. 620, it says transaction failed but my bank shows the amount debited',{app:'zomato',prob:'failed',amt:620,day:'2026-12-19'}],
 ['Booked train ticket on IRCTC on 18 Dec for 2,340 rupees. Payment failed and money gone from account',{app:'irctc',prob:'failed',amt:2340,day:'2026-12-18'}],
 ['PhonePe se dost ko 800 bheje the parso, fail ho gaya, account se kat gaye',{app:'phonepe',kind:'transfer',prob:'failed',amt:800,day:'2026-12-18'}],
 ['zepto payment failed yesterday, 349 was debited',{app:'zepto',prob:'failed',amt:349,day:'2026-12-19'}],
 ['My electricity bill payment of 1430 on Google Pay is still processing since yesterday',{name:'Google Pay',kind:'merchant',prob:'pending',amt:1430,day:'2026-12-19'}],
 ['Payment got declined, nothing was deducted, can I pay again on Zepto?',{app:'zepto',prob:'safe'}],
 ['Transferred 5k to my landlord via yono sbi on friday, transaction failed, balance reduced',{app:'yono',kind:'transfer',amt:5000,day:'2026-12-18',prob:'failed'}],
 ['Swiggy cancelled my order but payment was successful',{name:'Swiggy',prob:'order'}],
 ['I accidentally transferred money to a wrong UPI id',{prob:'wrong'}],
 ['Paytm charged me double for one recharge',{name:'Paytm',prob:'twice'}],
 ['got a call from bank guy, gave him OTP and 10000 is gone',{prob:'fraud'}],
 ['paise kat gaye but ticket nahi mila irctc',{app:'irctc',prob:'?status'}],
 ['money is stuck, blinkit',{name:'Blinkit',prob:'pending'}],
 ['amount debited twice from my account for uber ride',{name:'Uber',prob:'twice'}],
 ['food arrived cold from zomato want refund',{app:'zomato',prob:'order'}],
 ['upi transaction unsuccessful but money deducted, paid petrol pump 1000 today with phonepe',{app:'phonepe',kind:'merchant',prob:'failed',amt:1000,day:'2026-12-20'}],
 ['when will I get my money back, zomato payment failed 2 days ago and ₹275 was deducted',{app:'zomato',prob:'failed',amt:275,day:'2026-12-18'}],
 ['mera 1500 ka payment fail hua flipkart pe, paisa wapas kab aayega',{name:'Flipkart',prob:'?left',amt:1500}],
 ['what happens if bank does not refund on time',null,/₹100|Ombudsman/],['who do i contact about a failed payment',null,/UPI app/],['is there any time limit for refund',null,/1 day/],
 ['can u explain how phonepe works',null,/remote control/],['show me pain points of irctc',null,/no ticket arrives/],['what does appkaise do',null,/explains how/],['how do i use this',null,/tour/],
 ['will you save my messages',null,/stays in your browser/],['i want to talk to customer care',null,/Nobody is on duty/],['are you chatgpt',null,/not an AI model/],['how much is bitcoin today',null,/not sure I understood/],['refund for my gym membership',null,/not sure|app were you|went wrong/]];
let ok=0,bad=[];for(const[m,s,re]of C){const S=B.fresh('payresolve'),r=B.turn(S,m,NOW),txt=r.map(x=>strip(x.t)).join(' '),q=S.slot,e=[];for(const k in s||{}){const v=k==='day'&&q.day!=null?B.iso(q.day):q[k];if(v!==s[k])e.push(`${k}=${v} want ${s[k]}`)}if(re&&!re.test(txt))e.push('text: '+txt.slice(0,150));e.length?bad.push([m,e.join('; ')]):ok++}
console.log('second set: '+ok+' of '+C.length);bad.forEach(b=>console.log('✗',b[0],'\n   ',b[1]));
if(bad.length)process.exitCode=1}
if(bad.length)process.exitCode=1;
