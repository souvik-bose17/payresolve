/* PayResolve settings for the tour and chat in helper.js. Loaded first, so it can read the address before the page changes it. */
const SITE=(()=>{
const help=()=>{if(document.getElementById('v-help').hidden)goTo('help')},ask=n=>()=>{help();GUIDE.demo(n)};
const press=k=>document.querySelector(`#stb [data-sim="${k}"]`)?.click();
return{id:'payresolve',name:'PayResolve',accent:'#ff7a33',accentText:'#1c0c02',head:'#0a4a56',land:location.hash.slice(1),front:['','help'],
top:()=>document.querySelector('.top').getBoundingClientRect().bottom,
open:h=>{if(location.hash.slice(1)===h)scrollTo(0,0);else location.hash=h},
hi:{title:'Welcome to PayResolve',what:'It tells you when money from a failed UPI payment should be back, and what to do if it’s late.',why:'When a payment fails, people often don’t know where their money is or who to ask. PayResolve gives them a date, the next step and the company’s side of the story.',own:'My payment failed. Help me now',go:()=>{help();GUIDE.reset();document.querySelector('#gbody .op')?.focus()}},
tour:[
 {at:['#gbody>h2','#gbody>.ops'],h:'Start here: choose the app',p:'Pick the app you paid with. Press Next to follow a ₹450 Zomato order, or choose your own app.',before:ask(0)},
 {at:['#gbody>h2','#gbody>.ops'],h:'What were you paying for?',p:'This decides the deadline. A failed payment to a person should be back in one day. A business gets five.',before:ask(1)},
 {at:['#gbody>h2','#gbody>.ops'],h:'What went wrong?',p:'This choice matters most. RBI’s refund dates apply only when the payment itself failed, not when an order goes wrong.',before:ask(2)},
 {at:['#gbody>h2','#gform'],h:'When, and how much?',p:'These work out your refund date and anything extra you’re owed. You’re never asked for a PIN or transaction ID.',before:ask(3)},
 {at:['#gbody>h2','#gbody>.lead','#gbody>.tm'],h:'Here’s your answer',p:'You get a clear answer first. For a failed payment, that’s the date your money should be back.',before:ask(4)},
 {at:['.ans','#gbody>.rt'],h:'What to do next',p:'Follow these steps in order. For a failed payment, there’s also a message you can copy and send.',before:ask(4)},
 {at:'.me',h:'Get a real email',p:'Enter your own address and PayResolve sends you a demo email. It shows what a customer would receive.',before:ask(4)},
 {at:'#stb',h:'See behind the scenes',p:'On the left is what the customer sees. On the right is what the company’s support team sees. Next moves time to the deadline.',before:()=>{ask(4)();press('again')},next:'Go to the deadline'},
 {at:'#stb',h:'The deadline arrives',p:'The case is still open, so a manager gets a Jira issue. After today, ₹100 is added for each late day.',before:()=>{ask(4)();GUIDE.toDeadline()}},
 {at:'.desk>div',h:'The support desk',p:'This is the staff view. It lists every case by deadline and names its app. All the cases here are made up.',before:()=>goTo('demo')},
 {at:'#hp-chat',dock:true,h:'Stuck? Ask here',p:'Type what happened in your own words, in English or Hinglish. The helper works out your date and can write your complaint.'}],
tourEnd:()=>GUIDE.endDemo(),
done:{title:'That’s the whole workflow',text:'You can take the tour again from the Tour button at the bottom of the page.',b:[['Check my own payment',()=>{help();GUIDE.reset();scrollTo(0,0);document.querySelector('#gbody .op')?.focus({preventScroll:true})}],['Ask the helper a question',()=>CHAT.open()],['Read the case study',()=>goTo('study')]]}}})();
/* If someone answers a question during the tour, the tour moves with them. */
document.addEventListener('guide:step',e=>{const i=window.TOUR?TOUR.at():-1,n=e.detail;if(i>=0&&i<=3&&n!==i)setTimeout(()=>{if(TOUR.at()===i)TOUR.to(n)},0)});
