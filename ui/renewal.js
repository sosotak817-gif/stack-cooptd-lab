(()=>{'use strict';
for(const trigger of document.querySelectorAll('[data-renew-open]')){
 const dialog=document.getElementById(trigger.dataset.renewOpen);
 if(dialog?.showModal)trigger.addEventListener('click',()=>dialog.showModal());
}
const root=document.querySelector('main.renewal-units'),nav=root?.querySelector('[data-renew-tabs]');
if(!root||!nav||window!==window.parent)return; // The research iframe already has a tab controller.
const buttons=[...nav.querySelectorAll('[data-view]')],panels=[...root.querySelectorAll('[data-renew-view]')];
const views=new Set(buttons.map(button=>button.dataset.view));
function show(){
 const state=new URL(location.href).searchParams.get('tab'),key=views.has(state)?state:'compare';
 for(const button of buttons){const active=button.dataset.view===key;button.setAttribute('aria-current',String(active));}
 for(const panel of panels)panel.hidden=panel.dataset.renewView!==key;
}
nav.hidden=false;
nav.addEventListener('click',event=>{
 const button=event.target.closest('button[data-view]');if(!button||button.getAttribute('aria-current')==='true')return;
 const url=new URL(location.href);url.searchParams.set('tab',button.dataset.view);history.pushState(history.state,'',url);show();
});
window.addEventListener('popstate',show);
window.addEventListener('stack-lab:view-gem-compare',()=>nav.querySelector('[data-view=compare]').click());
show();
})();
