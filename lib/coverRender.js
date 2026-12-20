import { ImageResponse } from '@vercel/og';
const h=(type,props,...children)=>({type,props:{...props,children:children.length===1?children[0]:children}});
export function coverResponse(post,illustration=''){
 const title=String(post.title||'Zavron Solutions Insights').slice(0,200);
 const category=String(post.categoryLabel||'Digital growth').slice(0,40);
 const font=title.length>115?50:title.length>85?58:67;
 const label={display:'flex',fontSize:25,fontWeight:700,color:'#91d9eb',letterSpacing:2};
 return new ImageResponse(h('div',{style:{display:'flex',width:1600,height:900,background:'linear-gradient(135deg, #081c31 0%, #143d52 58%, #0d263a 100%)',color:'white',fontFamily:'sans-serif',padding:0,position:'relative'}},
   h('div',{style:{display:'flex',flexDirection:'column',justifyContent:'space-between',position:'absolute',left:64,top:64,width:884,height:772}},
    h('div',{style:{display:'flex',alignItems:'center',gap:18}},h('div',{style:{width:70,height:70,display:'flex',alignItems:'center',justifyContent:'center',background:'#ff820c',borderRadius:15,fontWeight:700,fontSize:51,color:'white'}},'Z'),h('div',{style:{display:'flex',flexDirection:'column'}},h('div',{style:{fontSize:31,fontWeight:700,letterSpacing:1.2}},'ZAVRON SOLUTIONS'),h('div',{style:{fontSize:20,color:'#a2d5e2',letterSpacing:2,marginTop:6}},'DIGITAL STRATEGY & TECHNOLOGY'))),
    h('div',{style:{display:'flex',flexDirection:'column',gap:23}},h('div',{style:label},category.toUpperCase()),h('div',{style:{width:884,fontSize:font,fontWeight:700,lineHeight:1.15,letterSpacing:-1.7,display:'flex'}},title),h('div',{style:{width:112,height:7,background:'#ff820c',borderRadius:6,marginTop:15}})),
    h('div',{style:{display:'flex',alignItems:'center',gap:14,fontSize:25,color:'#b3d7e2'}},h('div',{style:{width:13,height:13,borderRadius:8,background:'#14d4c7'}}),'zavronsolutions.com / blog')
   ),
   h('div',{style:{position:'absolute',left:1010,top:238,width:526,height:424,display:'flex',flexDirection:'column',justifyContent:'center'}},
    h('div',{style:{width:474,border:'2px solid #467587',borderRadius:30,background:'#0e273c',display:'flex',flexDirection:'column',padding:24,gap:22,boxShadow:'0 18px 45px rgba(0,0,0,0.2)'}},
     h('div',{style:{display:'flex',alignItems:'center',gap:9}},...['#ff820c','#14d4c7','#467587'].map(c=>h('div',{style:{width:14,height:14,borderRadius:9,background:c}}))),
     illustration?h('img',{src:illustration,width:474,height:290,style:{objectFit:'contain',borderRadius:15}}):h('div',{style:{display:'flex',flexDirection:'column',justifyContent:'center',height:290,padding:28,background:'#143d52',borderRadius:15,gap:24}},...([91,70,83,58].map((n,i)=>h('div',{style:{display:'flex',height:19,borderRadius:8,width:n+'%',background:i===0?'#ff820c':'#2a6575'}})))),
     h('div',{style:{display:'flex',fontSize:21,fontWeight:700,color:'#d1ecf0'}},'Practical insights for business growth')
    )
   )
 ),{width:1600,height:900});
}
