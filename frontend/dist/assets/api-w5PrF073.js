import{a as r}from"./index-DviUnZs9.js";const a=r.create();a.interceptors.request.use(e=>{const t=localStorage.getItem("ua_token");return t&&(e.headers.Authorization=`Bearer ${t}`),e});export{a};
