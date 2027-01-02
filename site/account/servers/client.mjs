import {AccountClient} from 'https://launcher.easter.company/account-client.mjs';

// AN ORDER BEING MADE, kept in this tab until it is paid, so signing in or up (Microsoft leaves the page), a reload
// or a closed payment page brings the person back to the checkout they left (Owen, 2026-12-31). It holds the plan,
// the server's name and the choices about extra usage: nothing about the account or the card.
// `back` is why the checkout opens by itself: 'signin', or 'stripe' while the payment page is open.
const ORDER='e-server-order';
export const order={
  read(){try{const held=JSON.parse(sessionStorage.getItem(ORDER));return held&&Date.now()-held.at<864e5?held:null;}catch{return null;}},
  keep(change){try{sessionStorage.setItem(ORDER,JSON.stringify({...this.read(),...change,at:Date.now()}));}catch{/* Only the head start is lost. */}},
  drop(){try{sessionStorage.removeItem(ORDER);}catch{}},
};

// The launcher owns sign-in, session storage and expiry. Use the client it authenticates
// for this document only. No additional session store or token in page state.
export class PortalClient extends AccountClient{
  #session;
  async me(token,signal){
    const account=await super.me(token,signal);
    this.#session={id:account.companyId,token};
    return account;
  }
  signed(created){
    const result=super.signed(created);
    this.#session={id:result.account.companyId,token:result.session.token};
    return result;
  }
  forget(){this.#session=null;}
  /** The plans are the same for everybody, signed in or not. */
  plans(signal){return this.call('/v2/accounts/instance-plans',{token:this.#session?.token,signal,method:'GET',timeout:30000});}
  /** What a discount code takes off. Anybody may ask; someone signed in also hears that they have used it. */
  coupon(code,signal){return this.call('/v2/accounts/instance-coupons/check',{token:this.#session?.token,signal,method:'POST',body:{code},timeout:30000});}
  matches(id){return this.#session?.id===id;}
  portalRequest(path,signal,body,method=body?'POST':'GET'){
    if(!this.#session)throw Error('Sign in again.');
    return this.call(path,{token:this.#session.token,signal,method,body,timeout:30000});
  }
}
