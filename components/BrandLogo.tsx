type BrandLogoProps={size?:number;showText?:boolean;mono?:boolean;className?:string};
export function BrandLogo({size=40,showText=true,className}:BrandLogoProps){
 return <span className={className} style={{display:"inline-flex",alignItems:"center",gap:10,color:"inherit"}}>
  <img src="/logo-header-128h.png" srcSet="/logo-header-64h.png 64w,/logo-header-128h.png 128w,/logo-header-256h.png 256w" sizes={`${size}px`} alt="Letter Share logo" width={size} height={size} style={{width:size,height:size,objectFit:"contain",flex:"none",borderRadius:6}} />
  {showText?<span style={{display:"flex",flexDirection:"column",lineHeight:1.2}}><span style={{fontFamily:"var(--font-serif-en)",fontWeight:700,fontSize:20,whiteSpace:"nowrap"}}>Letter Share</span><span lang="bn" style={{fontFamily:"var(--font-sans-bn)",fontSize:12,fontWeight:600,opacity:.8,whiteSpace:"nowrap"}}>হৃদয়ের ডাকঘর</span></span>:null}
 </span>;
}
export default BrandLogo;
