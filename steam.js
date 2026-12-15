    // Keep the CSS fallback and shader aligned with the same smoke-free image.
    (() => {
      const sec = document.getElementById('reserve');
      const box = sec && sec.querySelector('.rsv-steam');
      if (!box || !('IntersectionObserver' in window)) return;
      const img = box.parentNode.querySelector('img');
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let onScreen = false, raf = 0, gfx = null, canvas = null, ro = null, dead = false, q = 0.72, t = 7, last = 0, acc = 0, n = 0;

      const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform float uTime;
uniform vec4 uRect;      // canvas area in image units: x0, y0, width, height (x 0..1 across, y 0..1.5 downwards)

vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm4(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*snoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s*1.1; }

// divergence-free (curl) flow from a noise potential: swirls without sources or sinks
vec2 curl(vec2 p, float t, float sc){
  const float e=.03;
  vec3 b=vec3(p*sc, t*.17);
  float n0=snoise(b), nx=snoise(b+vec3(e,0.,0.)), ny=snoise(b+vec3(0.,e,0.));
  return vec2(ny-n0,-(nx-n0))*(sc/e);
}

void main(){
  vec2 P=vec2(uRect.x+vUv.x*uRect.z, uRect.y+(1.-vUv.y)*uRect.w);
  if(abs(P.x-.51)>.28||P.y<.03){gl_FragColor=vec4(0.);return;}   // nothing of the plume is ever out here
  float t=uTime;
  // carry the position backwards through the flow: laminar near the food, turbulent higher up
  float g=1.-smoothstep(.22,1.02,P.y);
  vec2 p=P;
  p+=curl(p,t,1.7)*(.0040+.0120*g);
  p+=curl(p,t+3.7,1.7)*(.0040+.0120*g);
  p+=curl(p+vec2(3.1,1.7),t*1.25,4.2)*(.0016+.0048*g);
  p+=curl(p+vec2(7.9,4.3),t*1.4,7.5)*(.0006+.0020*g);

  float d=0.;
  for(int k=0;k<3;k++){
    vec2 src=(k==0)?vec2(.505,.80):((k==1)?vec2(.600,1.03):vec2(.425,.93));
    float H=(k==0)?.74:((k==1)?.38:.34);
    float amp=(k==0)?1.:((k==1)?.5:.32);
    float seed=float(k)*4.1;
    float h=(src.y-P.y)/H;
    if(h>0.&&h<1.3){
      float sway=.040*sin(h*3.4+t*.42+seed)+.020*sin(h*8.2-t*.67+seed*2.1);
      float lat=p.x-src.x-sway*smoothstep(0.,.55,h);
      float sigma=.020+.072*pow(h,.78);
      float core=exp(-lat*lat/(sigma*sigma));
      float n=fbm4(vec3(p.x*(8.-3.*h)+seed, p.y*2.6+t*.32, t*.2+seed));
      float wisp=smoothstep(mix(-.62,-.24,smoothstep(0.,.5,h)),.52,n);
      float env=smoothstep(0.,.08,h)*(1.-smoothstep(.40,1.05,h+.20*n));
      d+=amp*core*pow(wisp,1.5)*env*(.55+1.25*pow(1.-clamp(h,0.,1.),1.6));
    }
  }
  d*=(1.-smoothstep(1.035,1.06,P.y))*smoothstep(.03,.10,P.y);
  float a=.58*(1.-exp(-1.9*d));                      // soft shoulder: dense folds never blow out to flat white
  vec3 col=mix(vec3(1.,.80,.68),vec3(1.,.90,.82),smoothstep(.06,.46,a));
  gl_FragColor=vec4(col*a, a);
}`;

      function build(c) {
        const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
        if (!gl) return null;
        const mk = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
        const vs = mk(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
        const fs = mk(gl.FRAGMENT_SHADER, FS);
        if (!vs || !fs) return null;
        const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
        gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        // the canvas covers x .08-.92 and y 0-1.06 of the photo (x across 0-1, y down 0-1.5)
        gl.uniform4f(gl.getUniformLocation(pr, 'uRect'), 0.08, 0, 0.84, 1.06);
        const uT = gl.getUniformLocation(pr, 'uTime');
        gl.clearColor(0, 0, 0, 0);
        return {
          size(w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } gl.viewport(0, 0, w, h); },
          draw(time) { gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(uT, time); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        };
      }

      // keep the drawing buffer at a fraction of the CSS size (smoke is soft) and never above ~0.5 MP
      function fit() {
        if (!gfx) return;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        const k = Math.min(q, Math.sqrt(520000 / (w * h)));
        gfx.size(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
        gfx.draw(t);
      }

      function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

      // anything goes wrong: back to the original photo and the CSS puffs
      function giveUp() {
        dead = true; stop();
        if (ro) ro.disconnect();
        box.classList.remove('is-gl');
        if (canvas) canvas.remove();
        gfx = null;
      }

      function frame(now) {
        raf = 0;
        if (dead || !onScreen || document.hidden) return;
        const dt = last ? now - last : 16; last = now;
        t += Math.min(dt, 50) / 1000;
        if (t > 1800) t = 7;                    // noise precision slowly degrades over hours: restart the flow after 30 min of viewing
        gfx.draw(t);
        acc += dt;
        if (++n === 40) {                       // average frame time over 40 frames
          const avg = acc / n; acc = 0; n = 0;
          if (avg > 38) { if (q > 0.44) { q *= 0.82; fit(); } else if (avg > 60) { giveUp(); return; } }
        }
        raf = requestAnimationFrame(frame);
      }

      function kick() { if (!raf && gfx && !dead && onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }

      function start() {
        const c = document.createElement('canvas');
        c.className = 'rsv-fx'; c.setAttribute('aria-hidden', 'true');
        const g = build(c);
        if (!g || !img) return;
        canvas = c; gfx = g;
        canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); giveUp(); });
        box.appendChild(canvas);
        box.classList.add('is-gl');
        if (window.innerWidth < 640) q = 0.6;
        fit();
        if ('ResizeObserver' in window) { ro = new ResizeObserver(fit); ro.observe(canvas); }
        requestAnimationFrame(() => canvas.classList.add('is-on'));
        kick();
      }

      // pause the CSS puffs and the shader whenever the section is off-screen
      new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        box.classList.toggle('is-paused', !onScreen);
        if (onScreen) kick(); else stop();
      }, { rootMargin: '160px' }).observe(sec);
      document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else kick(); });

      // build it shortly before the section scrolls into view, so the swap is never seen
      const pre = new IntersectionObserver(([e]) => { if (e.isIntersecting) { pre.disconnect(); start(); } }, { rootMargin: '900px' });
      pre.observe(sec);
    })();
