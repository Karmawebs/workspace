export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    if (url.pathname !== '/' && url.pathname !== '/portal') return new Response('Not found',{status:404});
    return new Response(null,{status:302, headers:{Location:'https://workspace.karmawebs.com/portal','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  },
};
