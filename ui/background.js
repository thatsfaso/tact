// The slow background, drawn on #chrome-bg. Shared by index.html and art.html.
(function () {
  var canvas = document.getElementById("chrome-bg");
  if (!canvas) return;
  var gl = canvas.getContext("webgl", { antialias: true, premultipliedAlpha: false });
  if (!gl) return;

  var vert = "\n    attribute vec2 a_pos;\n    void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }\n  ";
  var frag = "\n    precision highp float;\n    uniform vec2  u_res;\n    uniform float u_time;\n    uniform vec2  u_mouse;\n\n    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n    float noise(vec2 p){\n      vec2 i = floor(p), f = fract(p);\n      float a = hash(i);\n      float b = hash(i + vec2(1.0,0.0));\n      float c = hash(i + vec2(0.0,1.0));\n      float d = hash(i + vec2(1.0,1.0));\n      vec2 u = f*f*(3.0-2.0*f);\n      return mix(a,b,u.x) + (c-a)*u.y*(1.0-u.x) + (d-b)*u.x*u.y;\n    }\n    float fbm(vec2 p){\n      float v = 0.0; float a = 0.5;\n      for(int i=0;i<5;i++){ v += a*noise(p); p *= 2.02; a *= 0.5; }\n      return v;\n    }\n\n    void main(){\n      vec2 uv = (gl_FragCoord.xy - 0.5*u_res) / min(u_res.x, u_res.y);\n      vec2 p = uv * 1.4;\n      float t = u_time * 0.06;\n\n      vec2 m = (u_mouse - 0.5*u_res)/min(u_res.x,u_res.y);\n      vec2 q = p + 0.18*vec2(fbm(p + t), fbm(p - t + 3.1));\n      vec2 r = q + 0.22*vec2(fbm(q + 1.7*m + t*1.3), fbm(q + 4.2 - t));\n\n      float f = fbm(r * 1.2 + t*0.5);\n\n      float ridge = sin( (r.x*2.4 + r.y*1.1) * 3.14159 + f*5.0 + t*1.2 );\n      ridge = 0.5 + 0.5 * ridge;\n      ridge = pow(ridge, 1.8);\n\n      vec3 ivory  = vec3(0.972, 0.964, 0.945);\n      vec3 bone   = vec3(0.918, 0.906, 0.879);\n      vec3 pearl  = vec3(0.835, 0.835, 0.842);\n      vec3 ink    = vec3(0.760, 0.748, 0.735);\n\n      vec3 col = mix(ivory, bone, smoothstep(0.15, 0.85, f));\n      col = mix(col, pearl, ridge*0.55);\n      col = mix(col, ink, smoothstep(0.7, 1.05, ridge*0.9 + f*0.4) * 0.35);\n\n      col += 0.012 * sin(vec3(0.0, 0.6, 1.2) + t*1.4 + f*3.0);\n\n      float v = smoothstep(1.25, 0.35, length(uv*vec2(1.0, 0.95)));\n      col *= mix(0.9, 1.0, v);\n\n      gl_FragColor = vec4(col, 1.0);\n    }\n  ";

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
  var a_pos = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(a_pos);
  gl.vertexAttribPointer(a_pos, 2, gl.FLOAT, false, 0, 0);

  var u_res   = gl.getUniformLocation(prog, "u_res");
  var u_time  = gl.getUniformLocation(prog, "u_time");
  var u_mouse = gl.getUniformLocation(prog, "u_mouse");

  var mouse = [window.innerWidth * 0.5, window.innerHeight * 0.5];
  var target = mouse.slice();
  window.addEventListener("pointermove", function(e) {
    target = [e.clientX, window.innerHeight - e.clientY];
  });

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width  = Math.floor(window.innerWidth  * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width  = window.innerWidth  + "px";
    canvas.style.height = window.innerHeight + "px";
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resize);
  resize();

  var start = performance.now();
  function frame() {
    mouse[0] += (target[0] - mouse[0]) * 0.05;
    mouse[1] += (target[1] - mouse[1]) * 0.05;
    gl.uniform2f(u_res,   canvas.width, canvas.height);
    gl.uniform1f(u_time,  (performance.now() - start) / 1000);
    gl.uniform2f(u_mouse, mouse[0] * (window.devicePixelRatio || 1), mouse[1] * (window.devicePixelRatio || 1));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(frame);
  }
  frame();
})();
