export const categories=['All','T-Shirts','Notebooks','Accessories']
export const sizes=['S','M','L','XL','XXL']
export const products=[
 ['Burnstore Oversized Tee',999,1,'Washed black','A boxy, dropped-shoulder tee with the Burnstore tag across the back. Heavyweight 240 GSM cotton.',[6,9,8,5,3]],
 ['16 Bars Lyric Notebook',349,2,'Black','An A5 spiral notebook with 160 ruled pages. Lay it flat to write a verse or fold it back to record in the booth.',35],
 ['Flame B Cap',549,3,'Washed black','A six-panel cotton cap with an embroidered B, curved brim and adjustable metal buckle.',18],
 ['Boombox Oversized Tee',1099,1,'Bone white','A vintage boombox print on a relaxed, heavyweight 240 GSM cotton tee. Cut wide through the chest.',[5,8,10,7,3]],
 ['Offline Lyric Notebook',349,2,'Red','An A5 spiral notebook with a hard cover and 160 blank pages for bars, sketches and set lists.',30],
 ['Mixtape Canvas Tote',449,3,'Natural','An everyday cotton canvas tote with a cassette print, long shoulder straps and room for your records. 38 × 42 cm.',22],
 ['Cypher Oversized Tee',999,1,'Washed red','A relaxed cotton tee in a deep red wash. The vintage mic graphic is printed across the front on 240 GSM cotton.',[5,8,9,6,3]],
 ['Boombox Keychain',199,3,'Black','A pocket-sized tribute to the boombox. Flexible rubber with a silver-tone metal split ring. 6 cm wide.',35]
].map(([name,price,cat,color,desc,stock],id)=>({id,name,price,cat,color,desc,variants:cat===1?Object.fromEntries(sizes.map((s,i)=>[s,stock[i]])):{'One size':stock}}))
export const shipping=amount=>amount>=999?0:69
