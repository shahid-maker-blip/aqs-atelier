const API = `${(window.AQS_API_BASE || "").replace(/\/$/, "")}/api`;
let token = localStorage.getItem("aqs_token") || "";
let user = JSON.parse(localStorage.getItem("aqs_user") || "null");
let products = [], cart = JSON.parse(localStorage.getItem("aqs_cart") || "[]"), activeCategory = "";
const $ = s => document.querySelector(s);
const money = n => "Rs. " + Number(n || 0).toLocaleString("en-PK");
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path, options={}) {
  const headers = {...(options.headers||{})};
  if(token) headers.Authorization = "Bearer "+token;
  if(options.body && !(options.body instanceof FormData)) headers["Content-Type"]="application/json";
  const r = await fetch(API+path,{...options,headers});
  const data = await r.json().catch(()=>({detail:"Unexpected server response"}));
  if(!r.ok) throw new Error(data.detail || "Something went wrong.");
  return data;
}
function toast(msg,ms){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("show"),ms||Math.max(2600,msg.length*60))}
// Shrink photos in the browser so uploads stay small (hosting limit ~4.5 MB per request) and pages load fast.
async function compressImage(file,maxSide=1600,quality=0.85){
 try{
  const bmp=await createImageBitmap(file);
  const scale=Math.min(1,maxSide/Math.max(bmp.width,bmp.height));
  const c=document.createElement("canvas");c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);
  const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",quality));
  if(!blob) return file;
  return new File([blob],file.name.replace(/\.[^.]+$/,"")+".jpg",{type:"image/jpeg"});
 }catch(e){return file}
}
function saveCart(){localStorage.setItem("aqs_cart",JSON.stringify(cart));$("#cartCount").textContent=cart.reduce((n,x)=>n+x.quantity,0)}
function showDrawer(id){$("#overlay").classList.add("show");$(id).classList.add("open")}
function closeAll(){$("#overlay").classList.remove("show");document.querySelectorAll(".drawer").forEach(x=>x.classList.remove("open"));$("#modalWrap").classList.remove("show")}
document.querySelectorAll("[data-close]").forEach(x=>x.addEventListener("click",closeAll));
$("#overlay").onclick=closeAll; $("#year").textContent=new Date().getFullYear();
$("#menuBtn").onclick=()=>$("#nav").classList.toggle("show");
document.querySelectorAll("#nav a[data-category]").forEach(a=>a.onclick=()=>{activeCategory=a.dataset.category;loadProducts();$("#nav").classList.remove("show")});
document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));loadProducts()});
$("#search").oninput=()=>loadProducts();
async function loadProducts(){
 try{products=await api("/products?"+new URLSearchParams({category:activeCategory,search:$("#search").value}));renderProducts()}
 catch(e){$("#products").innerHTML=`<div class="empty">${esc(e.message)}. Start the API server and refresh.</div>`}
}
function renderProducts(){
 if(!products.length){$("#products").innerHTML='<div class="empty">No pieces found. Try another search.</div>';return}
 $("#products").innerHTML=products.map(p=>`<article class="product-card">
 <div class="product-image">${(p.images?.[0]||p.image)?`<img src="${esc(p.images?.[0]||p.image)}" alt="${esc(p.name)}">`:`<div class="placeholder-art">AQS<br>Atelier</div>`}
 ${p.label?`<span class="product-label">${esc(p.label)}</span>`:""}${!p.in_stock?'<span class="product-label out-label" style="left:auto;right:12px">OUT OF STOCK</span>':""}</div>
 <div class="product-info"><small>${esc(p.category)}</small><h3>${esc(p.name)}</h3><div class="price">${money(p.sale_price??p.price)} ${p.sale_price?`<span class="old-price">${money(p.price)}</span>`:""}</div>
 <div class="product-actions"><button onclick="quickAdd(${p.id})" ${!p.in_stock?"disabled":""}>${p.in_stock?"Add to bag":"Unavailable"}</button><button onclick="details(${p.id})">View details</button></div></div></article>`).join("");
}
function details(id){
 const p=products.find(x=>x.id===id);if(!p)return;
 const gallery=(p.images?.length?p.images:(p.image?[p.image]:[]));
 $("#modalContent").innerHTML=`${gallery.length?`<div class="product-detail-gallery">${gallery.map(src=>`<img src="${esc(src)}" alt="${esc(p.name)}">`).join("")}</div>`:""}<p class="eyebrow">${esc(p.category)}</p><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p><p><b>${money(p.sale_price??p.price)}</b> ${p.sale_price?`<s>${money(p.price)}</s>`:""}</p>
 <div class="field"><label>Size</label><select id="detailSize"><option value="">Choose size</option>${p.sizes.map(s=>`<option>${esc(s)}</option>`).join("")}</select></div>
 <div class="field"><label>Colour</label><select id="detailColor"><option value="">Choose colour</option>${p.colors.map(c=>`<option>${esc(c)}</option>`).join("")}</select></div>
 <p class="form-note">${p.in_stock?`${p.stock} piece(s) currently available.`:"Currently out of stock."}</p><button class="btn btn-dark full" ${!p.in_stock?"disabled":""} onclick="addCart(${p.id},$('#detailSize').value,$('#detailColor').value)">Add to bag</button>`;
 $("#modalWrap").classList.add("show");
}
function quickAdd(id){const p=products.find(x=>x.id===id);if(!p)return;if(p.sizes.length||p.colors.length){details(id);return}addCart(id,"","")}
function addCart(id,size,color){
 const p=products.find(x=>x.id===id);if(!p||!p.in_stock)return;
 if(p.sizes.length&&!size){toast("Please choose a size.");return}
 if(p.colors.length&&!color){toast("Please choose a colour.");return}
 const existing=cart.find(x=>x.product_id===id&&x.size===size&&x.color===color);
 if(existing){if(existing.quantity>=p.stock){toast("You've added all available stock.");return}existing.quantity++}
 else cart.push({product_id:id,name:p.name,price:p.sale_price??p.price,size,color,quantity:1,image:p.image});
 saveCart();renderCart();closeAll();toast("Added to your bag.");
}
function renderCart(){
 const total=cart.reduce((n,x)=>n+x.price*x.quantity,0);
 $("#cartSubtotal").textContent=money(total);
 $("#cartItems").innerHTML=cart.length?cart.map((x,i)=>`<div class="cart-row"><div class="cart-thumb">AQS</div><div><h4>${esc(x.name)}</h4><p>${esc(x.size)} ${x.color?"· "+esc(x.color):""}</p><b>${money(x.price)}</b><div class="qty"><button onclick="changeQty(${i},-1)">−</button>${x.quantity}<button onclick="changeQty(${i},1)">+</button><button class="link-btn" onclick="removeCart(${i})">Remove</button></div></div></div>`).join(""):'<div class="empty">Your bag is waiting for something lovely.</div>';
}
function changeQty(i,d){cart[i].quantity+=d;if(cart[i].quantity<=0)cart.splice(i,1);saveCart();renderCart()}
function removeCart(i){cart.splice(i,1);saveCart();renderCart()}
$("#cartBtn").onclick=()=>{renderCart();showDrawer("#cartDrawer")};
$("#accountBtn").onclick=()=>{renderAccount();showDrawer("#accountDrawer")};
function renderAccount(){
 $("#accountTitle").textContent=user?`Hello, ${user.name.split(" ")[0]}`:"Your account";
 if(!user){$("#accountContent").innerHTML=`<div class="admin-tabs"><button onclick="authForm('login')">Log in</button><button onclick="authForm('register')">Create account</button></div><div id="authFields"></div>`;authForm("login");return}
 $("#accountContent").innerHTML=`<p class="form-note">${esc(user.email)}</p><div class="admin-tabs"><button onclick="profileForm()">My profile</button><button onclick="myOrders()">My orders</button>${user.role==="admin"?'<button onclick="adminPanel()">Store admin</button>':""}</div><div id="accountPanel"><button class="btn btn-outline full" onclick="profileForm()">Edit profile</button><button class="btn btn-dark full" style="margin-top:10px" onclick="logout()">Log out</button></div>`;
}
function authForm(mode){
 $("#authFields").innerHTML=`<h2>${mode==="login"?"Welcome back":"Create your account"}</h2><form id="authForm">${mode==="register"?'<div class="field"><label>Full name</label><input name="name" required></div>':""}<div class="field"><label>Email address</label><input name="email" type="email" required></div>${mode==="register"?'<div class="field"><label>Phone number</label><input name="phone"></div>':""}<div class="field"><label>Password</label><input name="password" type="password" minlength="8" required></div><button class="btn btn-dark full">${mode==="login"?"Log in":"Create account"}</button><p class="form-note">Your account helps you review orders and manage your details.</p></form>`;
 $("#authForm").onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));try{const r=await api("/auth/"+mode,{method:"POST",body:JSON.stringify(d)});token=r.token;user=r.user;localStorage.setItem("aqs_token",token);localStorage.setItem("aqs_user",JSON.stringify(user));renderAccount();toast("You're signed in.")}catch(err){toast("Could not save: "+err.message,8000)}};
}
function logout(){token="";user=null;localStorage.removeItem("aqs_token");localStorage.removeItem("aqs_user");renderAccount();toast("You have logged out.")}
function profileForm(){
 $("#accountPanel").innerHTML=`<h2>My profile</h2><form id="profileForm"><div class="field"><label>Name</label><input name="name" value="${esc(user.name)}" required></div><div class="field"><label>Email</label><input value="${esc(user.email)}" disabled></div><div class="field"><label>Phone</label><input name="phone" value="${esc(user.phone||"")}"></div><button class="btn btn-dark full">Save details</button></form>`;
 $("#profileForm").onsubmit=async e=>{e.preventDefault();try{user=await api("/profile",{method:"PUT",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});localStorage.setItem("aqs_user",JSON.stringify(user));renderAccount();toast("Profile updated.")}catch(err){toast(err.message)}};
}
async function myOrders(){
 try{const orders=await api("/orders");$("#accountPanel").innerHTML="<h2>My orders</h2>"+(orders.length?orders.map(o=>`<div class="order-card"><b>Order #${o.id}</b> · ${new Date(o.created_at).toLocaleDateString()}<p>${o.items.map(i=>`${esc(i.name)} × ${i.quantity}`).join("<br>")}</p><p>Total: <b>${money(o.total)}</b></p><p>Status: <span class=\"status\">${esc(o.status)}</span></p><small>${esc(o.payment_method)}</small></div>`).join(""):'<p class="form-note">You have not placed an order yet.</p>')}catch(e){toast(e.message)}
}
$("#checkoutBtn").onclick=()=>{
 if(!cart.length){toast("Your bag is empty.");return}
 if(!user){closeAll();renderAccount();showDrawer("#accountDrawer");toast("Please log in before checkout.");return}
 $("#modalContent").innerHTML=`<p class="eyebrow">ALMOST YOURS</p><h2>Checkout</h2><form id="checkoutForm">
 <div class="field"><label>Delivery address</label><textarea name="address" required placeholder="House, street, area"></textarea></div><div class="form-grid"><div class="field"><label>City</label><input name="city" required></div><div class="field"><label>Phone</label><input name="phone" value="${esc(user.phone||"")}" required></div></div>
 <div class="field"><label>Payment method</label><select name="payment_method"><option>Cash on Delivery</option><option>Bank Transfer</option><option>JazzCash / Easypaisa</option></select></div>
 <div class="field"><label>Payment reference / notes (optional)</label><input name="payment_note" placeholder="Reference number, if already paid"></div>
 <p class="form-note">Shipping is Rs. 250 on orders below Rs. 10,000 and free above that. For bank or wallet transfers, the store will share payment instructions when confirming your order. Never enter card details here.</p>
 <button class="btn btn-dark full">Place order · ${money(cart.reduce((n,x)=>n+x.price*x.quantity,0)+(cart.reduce((n,x)=>n+x.price*x.quantity,0)<10000?250:0))}</button></form>`;
 closeAll();$("#modalWrap").classList.add("show");
 $("#checkoutForm").onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));try{const r=await api("/orders",{method:"POST",body:JSON.stringify({...d,items:cart})});cart=[];saveCart();renderCart();closeAll();toast("Order #"+r.order_id+" placed successfully.");renderAccount();showDrawer("#accountDrawer");myOrders()}catch(err){toast(err.message);loadProducts()}};
};
async function adminPanel(){
 $("#accountPanel").innerHTML=`<h2>Store dashboard</h2><div class="admin-tabs"><button onclick="adminProducts()">Products</button><button onclick="adminOrders()">Orders</button></div><div id="adminContent"></div>`;adminProducts();
}
async function adminProducts(){
 const list=await api("/products");$("#adminContent").innerHTML=`<button class="btn btn-dark full" onclick="productForm()">+ Add a product</button><div class="admin-list">${list.map(p=>`<div class="admin-item"><span><b>${esc(p.name)}</b><br>${money(p.sale_price??p.price)} · Stock ${p.stock}<br><small>${(p.images||[]).length} photo(s)</small></span><span><button class="link-btn" onclick="productForm(${p.id})">Edit</button><button class="link-btn delete-product" onclick="deleteProduct(${p.id},'${esc(p.name).replace(/'/g,"\\'")}')">Delete</button></span></div>`).join("")}</div>`;
}
async function deleteProduct(id,name){
 if(!confirm(`Delete "${name}" from your store?`)) return;
 try{await api("/admin/products/"+id,{method:"DELETE"});toast("Product deleted.");loadProducts();adminProducts()}
 catch(e){toast(e.message)}
}
async function productForm(id){
 const list=id?await api("/products"):[];const p=id?list.find(x=>x.id===id):null;
 let photoItems=[...(p?.images||((p?.image)?[p.image]:[]))].slice(0,6).map(src=>({src,existing:true}));
 $("#adminContent").innerHTML=`<h2>${p?"Edit product":"Add a product"}</h2><form id="productForm">
 <div class="field"><label>Product name</label><input name="name" required value="${esc(p?.name||"")}"></div>
 <div class="field"><label>Description</label><textarea name="description">${esc(p?.description||"")}</textarea></div>
 <div class="form-grid"><div class="field"><label>Category</label><select name="category">${["Ready to Wear","Pret","Formal","Accessories","Unstitched"].map(x=>`<option ${p?.category===x?"selected":""}>${x}</option>`).join("")}</select></div><div class="field"><label>Label</label><select name="label">${["","NEW","BEST SELLER","SALE","LIMITED"].map(x=>`<option ${p?.label===x?"selected":""}>${x}</option>`).join("")}</select></div>
 <div class="field"><label>Price (PKR)</label><input name="price" type="number" min="0" step="1" required value="${p?.price??""}"></div><div class="field"><label>Sale price (optional)</label><input name="sale_price" type="number" min="0" value="${p?.sale_price??""}"></div>
 <div class="field"><label>Sizes (comma separated)</label><input name="sizes" value="${esc((p?.sizes||[]).join(", "))}" placeholder="S, M, L, XL"></div><div class="field"><label>Colours (comma separated)</label><input name="colors" value="${esc((p?.colors||[]).join(", "))}" placeholder="Black, Ivory"></div>
 <div class="field"><label>Stock quantity</label><input name="stock" type="number" min="0" required value="${p?.stock??0}"></div>
 <div class="field full-field"><label>Product photos — maximum 6 (JPG, PNG or WEBP; large photos are resized automatically)</label><input id="productPhotos" type="file" accept="image/png,image/jpeg,image/webp" multiple><div id="photoCount" class="form-note"></div><div id="photoPreview" class="photo-preview"></div></div></div>
 <p class="form-note">Add up to six photos per product. Select additional photos when editing to add them to the existing ones. Remove any photo using its × button. Set stock to 0 to show Out of Stock.</p><button class="btn btn-dark full">Save product</button></form>`;
 const preview=()=>{$("#photoCount").textContent=`${photoItems.length} of 6 photos selected`;$("#photoPreview").innerHTML=photoItems.map((item,i)=>`<div class="photo-preview-item"><img src="${esc(item.src)}" alt="Product photo ${i+1}"><button type="button" onclick="removeProductPhoto(${i})">×</button></div>`).join("")};
 window.removeProductPhoto=i=>{photoItems.splice(i,1);preview()};
 preview();
 $("#productPhotos").onchange=()=>{const files=[...$("#productPhotos").files];if(photoItems.length+files.length>6){toast(`You can add only ${6-photoItems.length} more photo(s).`);$("#productPhotos").value="";return}$("#productPhotos").value="";$("#photoCount").textContent="Preparing photos…";(async()=>{for(const original of files){if(original.size>25*1024*1024){toast(`${original.name} is larger than 25 MB.`);continue}const file=await compressImage(original);if(file.size>4*1024*1024){toast(`${original.name} is still too large after resizing.`);continue}photoItems.push({src:URL.createObjectURL(file),file,existing:false})}preview()})()};
 $("#productForm").onsubmit=async e=>{e.preventDefault();const f=e.target;try{
   const images=[];
   const btn=f.querySelector("button.btn");btn.disabled=true;let n=0;
   try{for(const item of photoItems){if(item.existing){images.push(item.src)}else{n++;btn.textContent=`Uploading photo ${n}…`;const fd=new FormData();fd.append("file",item.file);const up=await api("/admin/upload",{method:"POST",body:fd});images.push(up.url);item.existing=true;item.src=up.url}}}
   finally{btn.disabled=false;btn.textContent="Save product"}

   const val=Object.fromEntries(new FormData(f));const data={...val,price:Number(val.price),sale_price:val.sale_price?Number(val.sale_price):null,stock:Number(val.stock),sizes:val.sizes.split(",").map(x=>x.trim()).filter(Boolean),colors:val.colors.split(",").map(x=>x.trim()).filter(Boolean),images,active:true};
   await api("/admin/products"+(id?"/"+id:""),{method:id?"PUT":"POST",body:JSON.stringify(data)});toast("Product saved.");loadProducts();adminProducts()
 }catch(err){toast(err.message)}};
}
async function adminOrders(){
 const orders=await api("/admin/orders");$("#adminContent").innerHTML="<h2>Customer orders</h2>"+(orders.length?orders.map(o=>`<div class="order-card"><b>#${o.id} · ${esc(o.customer_name)}</b><p>${esc(o.customer_email)} · ${esc(o.phone)}</p><p>${o.items.map(i=>`${esc(i.name)} × ${i.quantity}`).join(", ")}</p><p>${esc(o.address)}, ${esc(o.city)} · ${money(o.total)}</p><p>${esc(o.payment_method)}</p><select onchange="updateOrder(${o.id},this.value)">${["Pending","Confirmed","Processing","Shipped","Delivered","Cancelled"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></div>`).join(""):'<p class="form-note">No orders yet.</p>');
}
async function updateOrder(id,status){try{await api("/admin/orders/"+id,{method:"PATCH",body:JSON.stringify({status})});toast("Order status updated.")}catch(e){toast(e.message)}}
$("#modalWrap").addEventListener("click",e=>{if(e.target===$("#modalWrap"))closeAll()});
$("#products").addEventListener("click",()=>{});
saveCart();renderCart();loadProducts();
