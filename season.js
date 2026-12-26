// What time of year it is in Spain, for the decorations, the seasonal ride and some of the hats.
const SEASONS={
  navidad:{name:'Christmas',plate:'¡FELICES FIESTAS!',ids:['navidad','navidulce','dulce','juguete','cola','cadena','anuncio','chuche','abuela','bebida']},
  carnaval:{name:'Carnival',plate:'¡CARNAVAL!',ids:['fiesta','dulce','baile','cancion','finde','cantante','rojo','concurso','regional','bebida']},
  fallas:{name:'Fallas',plate:'¡FALLAS!',ids:['fiesta','arroz','dulce','monumento','bebida','finde','regional','rojo','baile','barrio']},
  verano:{name:'Summer',plate:'¡AL AGUA!',ids:['verano','playa','isla','helado','veranoc','pueblov','costa','carretera','pescado','fruta']}
};
const SEASON=(()=>{
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()).map(x=>[x.type,+x.value])),{year:y,month:m,day:d}=p;
  if(m===12&&d>7||m===1&&d<7)return'navidad'; // up to Reyes
  const a=y%19,b=y/100|0,c=y%100,h=(19*a+b-(b>>2)-((b-((b+8)/25|0)+1)/3|0)+15)%30,l=(32+2*(b%4)+2*(c>>2)-h-c%4)%7,k=(a+11*h+22*l)/451|0,n=h+l-7*k+114;
  const easter=Date.UTC(y,(n/31|0)-1,n%31+1),off=Math.round((Date.UTC(y,m-1,d)-easter)/864e5); // Ash Wednesday is 46 days before Easter
  if(off>=-52&&off<=-46)return'carnaval';
  if(m===3&&d<20)return'fallas';
  return m===7||m===8?'verano':'';
})();
