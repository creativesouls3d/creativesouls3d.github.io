/**
 * Creative Souls 3D - Batch Order Print Engine
 * Generates batch shipping labels, invoices, packing slips, and compact parcel tags.
 * Supports flexible paper sizes (A4, A5, Letter, Thermal 4x6, Thermal 4x4, Thermal 3x2, Custom),
 * smart auto-packing to maximum sheet capacity, customizable layout grids, barcodes, and live sheet preview.
 * Fully connects to Firestore db.collection("orders") and local cache to dynamically pull real customer
 * details, shipping addresses, phone numbers, itemized customizations, and prices.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BatchOrderPrint = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ── 1. CODE 128B BARCODE PATTERNS ────────────────────────────────
  const CODE128_PATTERNS = [
    "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
    "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
    "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
    "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
    "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
    "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
    "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
    "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
    "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
    "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
    "114131", "311141", "411131", "211412", "211214", "211232", "2331112"
  ];

  function generateBarcodeSVG(text, height = 44, barWidth = 1.8) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    let checksum = 104;
    const codes = [104];
    for (let i = 0; i < clean.length; i++) {
      const code = clean.charCodeAt(i) - 32;
      if (code >= 0 && code <= 95) {
        codes.push(code);
        checksum += code * (i + 1);
      }
    }
    codes.push(checksum % 103);
    codes.push(106);

    let patternStr = '';
    for (const c of codes) {
      patternStr += CODE128_PATTERNS[c] || '';
    }

    let totalModules = 0;
    for (let i = 0; i < patternStr.length; i++) {
      totalModules += parseInt(patternStr[i], 10);
    }

    const quietZone = 8;
    const totalWidth = (totalModules + quietZone * 2) * barWidth;
    let currentX = quietZone * barWidth;
    let barsSvg = '';

    for (let i = 0; i < patternStr.length; i++) {
      const width = parseInt(patternStr[i], 10) * barWidth;
      if (i % 2 === 0) {
        barsSvg += `<rect x="${currentX.toFixed(1)}" y="0" width="${width.toFixed(1)}" height="${height}" fill="#0f172a"/>`;
      }
      currentX += width;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalWidth)} ${height + 15}" class="batch-barcode-svg" style="max-width:100%;height:auto;display:block;margin:0 auto;" aria-label="Barcode for ${clean}">
      <rect width="${Math.ceil(totalWidth)}" height="${height + 15}" fill="#ffffff"/>
      ${barsSvg}
      <text x="${(totalWidth / 2).toFixed(1)}" y="${height + 12}" font-family="monospace, 'JetBrains Mono', Courier" font-size="10" font-weight="700" text-anchor="middle" fill="#0f172a" letter-spacing="1.5">${clean}</text>
    </svg>`;
  }

  // ── 2. ISO/IEC 18004 STANDARD QR CODE GENERATOR ────────────────
  const createQRCode = (function () {
    var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(l=4*u+17),e(0,0),e(l-7,0),e(0,l-7),i(),o(),v(t,r),7<=u&&h(t),null==n&&(n=w(u,f,c)),d(n,r)}var u=t,f=y[r],g=null,l=0,n=null,c=[],s={},e=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||l<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||l<=r+n||(g[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},o=function(){for(var t=8;t<l-8;t+=1)null==g[t][6]&&(g[t][6]=t%2==0);for(var r=8;r<l-8;r+=1)null==g[6][r]&&(g[6][r]=r%2==0)},i=function(){for(var t=B.getPatternPosition(u),r=0;r<t.length;r+=1)for(var e=0;e<t.length;e+=1){var n=t[r],o=t[e];if(null==g[n][o])for(var i=-2;i<=2;i+=1)for(var a=-2;a<=2;a+=1)g[n+i][o+a]=-2==i||2==i||-2==a||2==a||0==i&&0==a}},h=function(t){for(var r=B.getBCHTypeNumber(u),e=0;e<18;e+=1){var n=!t&&1==(r>>e&1);g[Math.floor(e/3)][e%3+l-8-3]=n}for(e=0;e<18;e+=1){n=!t&&1==(r>>e&1);g[e%3+l-8-3][Math.floor(e/3)]=n}},v=function(t,r){for(var e=f<<3|r,n=B.getBCHTypeInfo(e),o=0;o<15;o+=1){var i=!t&&1==(n>>o&1);o<6?g[o][8]=i:o<8?g[o+1][8]=i:g[l-15+o][8]=i}for(o=0;o<15;o+=1){i=!t&&1==(n>>o&1);o<8?g[8][l-o-1]=i:o<9?g[8][15-o-1+1]=i:g[8][15-o-1]=i}g[l-8][8]=!t},d=function(t,r){for(var e=-1,n=l-1,o=7,i=0,a=B.getMaskFunction(r),u=l-1;0<u;u-=2)for(6==u&&(u-=1);;){for(var f=0;f<2;f+=1)if(null==g[n][u-f]){var c=!1;i<t.length&&(c=1==(t[i]>>>o&1)),a(n,u-f)&&(c=!c),g[n][u-f]=c,-1==(o-=1)&&(i+=1,o=7)}if((n+=e)<0||l<=n){n-=e,e=-e;break}}},w=function(t,r,e){for(var n=b.getRSBlocks(t,r),o=M(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=C(i[u],l.getLength()-1).mod(l);a[u]=new Array(l.getLength()-1);for(g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=0<=s?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};s.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=x(t);break;case"Alphanumeric":e=m(t);break;case"Byte":e=L(t);break;case"Kanji":e=D(t);break;default:throw"mode:"+r}c.push(e),n=null},s.isDark=function(t,r){if(t<0||l<=t||r<0||l<=r)throw t+","+r;return g[t][r]},s.getModuleCount=function(){return l},s.make=function(){if(u<1){for(var t=1;t<40;t++){for(var r=b.getRSBlocks(t,f),e=M(),n=0;n<c.length;n++){var o=c[n];e.put(o.getMode(),4),e.put(o.getLength(),B.getLengthInBits(o.getMode(),t)),o.write(e)}var i=0;for(n=0;n<r.length;n++)i+=r[n].dataCount;if(e.getLengthInBits()<=8*i)break}u=t}a(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){a(!0,e);var n=B.getLostPoint(s);(0==e||n<t)&&(t=n,r=e)}return r}())},s.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<s.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<s.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=s.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},s.createSvgTag=function(t,r,e,n){var o={};"object"==typeof t&&(t=(o=t).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,f,c=s.getModuleCount()*t+2*r,g="";for(f="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",g+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',g+=o.scalable?"":' width="'+c+'px" height="'+c+'px"',g+=' viewBox="0 0 '+c+" "+c+'" ',g+=' preserveAspectRatio="xMinYMin meet"',g+=n.text||e.text?' role="img" aria-labelledby="'+p([n.id,e.id].join(" ").trim())+'"':"",g+=">",g+=n.text?'<title id="'+p(n.id)+'">'+p(n.text)+"</title>":"",g+=e.text?'<description id="'+p(e.id)+'">'+p(e.text)+"</description>":"",g+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',g+='<path d="',a=0;a<s.getModuleCount();a+=1)for(u=a*t+r,i=0;i<s.getModuleCount();i+=1)s.isDark(a,i)&&(g+="M"+(i*t+r)+","+u+f);return g+='" stroke="transparent" fill="black"/>',g+="</svg>"},s.createDataURL=function(o,t){o=o||2,t=void 0===t?4*o:t;var r=s.getModuleCount()*o+2*t,i=t,a=r-t;return I(r,r,function(t,r){if(i<=t&&t<a&&i<=r&&r<a){var e=Math.floor((t-i)/o),n=Math.floor((r-i)/o);return s.isDark(n,e)?0:1}return 1})},s.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=s.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=s.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=p(e),o+='"'),o+="/>"};var p=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return s.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*s.getModuleCount()+2*t,u=t,f=a-t,c={"██":"█","█ ":"▀"," █":"▄","  ":" "},g={"██":"▀","█ ":"▀"," █":" ","  ":" "},l="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<f&&u<=r&&r<f&&s.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<f&&u<=r+1&&r+1<f&&s.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",l+=t<1&&f<=r+1?g[i]:c[i];l+="\n"}return a%2&&0<t?l.substring(0,l.length-a-1)+Array(1+a).join("▀"):l.substring(0,l.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=s.getModuleCount()*t+2*r,u=r,f=a-r,c=Array(t+1).join("██"),g=Array(t+1).join("  "),l="",h="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),h="",n=0;n<a;n+=1)i=1,u<=n&&n<f&&u<=e&&e<f&&s.isDark(o,Math.floor((n-u)/t))&&(i=0),h+=i?c:g;for(o=0;o<t;o+=1)l+=h+"\n"}return l.substring(0,l.length-1)},s.renderTo2dContext=function(t,r){r=r||2;for(var e=s.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=s.isDark(n,o)?"black":"white",t.fillRect(n*r,o*r,r,r)},s}i.stringToBytes=(i.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,i.createStringToBytes=function(u,f){var i=function(){function t(){var t=r.read();if(-1==t)throw"eof";return t}for(var r=S(u),e=0,n={};;){var o=r.read();if(-1==o)break;var i=t(),a=t()<<8|t();n[String.fromCharCode(o<<8|i)]=a,e+=1}if(e!=f)throw e+" != "+f;return n}(),a="?".charCodeAt(0);return function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);if(n<128)r.push(n);else{var o=i[t.charAt(e)];"number"==typeof o?(255&o)==o?r.push(o):(r.push(o>>>8),r.push(255&o)):r.push(a)}}return r}};var r,t,a=1,u=2,o=4,f=8,y={L:1,M:0,Q:3,H:2},e=0,n=1,c=2,g=3,l=4,h=5,s=6,v=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],(t={}).getBCHTypeInfo=function(t){for(var r=t<<10;0<=d(r)-d(1335);)r^=1335<<d(r)-d(1335);return 21522^(t<<10|r)},t.getBCHTypeNumber=function(t){for(var r=t<<12;0<=d(r)-d(7973);)r^=7973<<d(r)-d(7973);return t<<12|r},t.getPatternPosition=function(t){return r[t-1]},t.getMaskFunction=function(t){switch(t){case e:return function(t,r){return(t+r)%2==0};case n:return function(t,r){return t%2==0};case c:return function(t,r){return r%3==0};case g:return function(t,r){return(t+r)%3==0};case l:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case h:return function(t,r){return t*r%2+t*r%3==0};case s:return function(t,r){return(t*r%2+t*r%3)%2==0};case v:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},t.getErrorCorrectPolynomial=function(t){for(var r=C([1],0),e=0;e<t;e+=1)r=r.multiply(C([1,w.gexp(e)],0));return r},t.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case o:case f:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case o:return 16;case f:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case o:return 16;case f:return 12;default:throw"mode:"+t}}},t.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);5<i&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},t);function d(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r}var w=function(){for(var r=new Array(256),e=new Array(256),t=0;t<8;t+=1)r[t]=1<<t;for(t=8;t<256;t+=1)r[t]=r[t-4]^r[t-5]^r[t-6]^r[t-8];for(t=0;t<255;t+=1)e[r[t]]=t;var n={glog:function(t){if(t<1)throw"glog("+t+")";return e[t]},gexp:function(t){for(;t<0;)t+=255;for(;256<=t;)t-=255;return r[t]}};return n}();function C(n,o){if(void 0===n.length)throw n.length+"/"+o;var r=function(){for(var t=0;t<n.length&&0==n[t];)t+=1;for(var r=new Array(n.length-t+o),e=0;e<n.length-t;e+=1)r[e]=n[e+t];return r}(),i={getAt:function(t){return r[t]},getLength:function(){return r.length},multiply:function(t){for(var r=new Array(i.getLength()+t.getLength()-1),e=0;e<i.getLength();e+=1)for(var n=0;n<t.getLength();n+=1)r[e+n]^=w.gexp(w.glog(i.getAt(e))+w.glog(t.getAt(n)));return C(r,0)},mod:function(t){if(i.getLength()-t.getLength()<0)return i;for(var r=w.glog(i.getAt(0))-w.glog(t.getAt(0)),e=new Array(i.getLength()),n=0;n<i.getLength();n+=1)e[n]=i.getAt(n);for(n=0;n<t.getLength();n+=1)e[n]^=w.gexp(w.glog(t.getAt(n))+r);return C(e,0).mod(t)}};return i}function p(){var e=[],o={writeByte:function(t){e.push(255&t)},writeShort:function(t){o.writeByte(t),o.writeByte(t>>>8)},writeBytes:function(t,r,e){r=r||0,e=e||t.length;for(var n=0;n<e;n+=1)o.writeByte(t[n+r])},writeString:function(t){for(var r=0;r<t.length;r+=1)o.writeByte(t.charCodeAt(r))},toByteArray:function(){return e},toString:function(){var t="";t+="[";for(var r=0;r<e.length;r+=1)0<r&&(t+=","),t+=e[r];return t+="]"}};return o}var k,A,b=(k=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],(A={}).getRSBlocks=function(t,r){var e=function(t,r){switch(r){case y.L:return k[4*(t-1)+0];case y.M:return k[4*(t-1)+1];case y.Q:return k[4*(t-1)+2];case y.H:return k[4*(t-1)+3];default:return}}(t,r);if(void 0===e)throw"bad rs block @ typeNumber:"+t+"/errorCorrectionLevel:"+r;for(var n,o,i=e.length/3,a=[],u=0;u<i;u+=1)for(var f=e[3*u+0],c=e[3*u+1],g=e[3*u+2],l=0;l<f;l+=1)a.push((n=g,o=void 0,(o={}).totalCount=c,o.dataCount=n,o));return a},A),M=function(){var e=[],n=0,o={getBuffer:function(){return e},getAt:function(t){var r=Math.floor(t/8);return 1==(e[r]>>>7-t%8&1)},put:function(t,r){for(var e=0;e<r;e+=1)o.putBit(1==(t>>>r-e-1&1))},getLengthInBits:function(){return n},putBit:function(t){var r=Math.floor(n/8);e.length<=r&&e.push(0),t&&(e[r]|=128>>>n%8),n+=1}};return o},x=function(t){var r=a,n=t,e={getMode:function(){return r},getLength:function(t){return n.length},write:function(t){for(var r=n,e=0;e+2<r.length;)t.put(o(r.substring(e,e+3)),10),e+=3;e<r.length&&(r.length-e==1?t.put(o(r.substring(e,e+1)),4):r.length-e==2&&t.put(o(r.substring(e,e+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return e},m=function(t){var r=u,n=t,e={getMode:function(){return r},getLength:function(t){return n.length},write:function(t){for(var r=n,e=0;e+1<r.length;)t.put(45*o(r.charAt(e))+o(r.charAt(e+1)),11),e+=2;e<r.length&&t.put(o(r.charAt(e)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return e},L=function(t){var r=o,e=i.stringToBytes(t),n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=0;r<e.length;r+=1)t.put(e[r],8)}};return n},D=function(t){var r=f,e=i.stringToBytesFuncs.SJIS;if(!e)throw"sjis not supported.";!function(){var t=e("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=e(t),n={getMode:function(){return r},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return n},S=function(t){var e=t,n=0,o=0,i=0,r={read:function(){for(;i<8;){if(n>=e.length){if(0==i)return-1;throw"unexpected end of file./"+i}var t=e.charAt(n);if(n+=1,"="==t)return i=0,-1;t.match(/^\s$/)||(o=o<<6|a(t.charCodeAt(0)),i+=6)}var r=o>>>i-8&255;return i-=8,r}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return r},I=function(t,r,e){for(var n=function(t,r){var n=t,o=r,l=new Array(t*r),e={setPixel:function(t,r,e){l[r*n+t]=e},write:function(t){t.writeString("GIF87a"),t.writeShort(n),t.writeShort(o),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(n),t.writeShort(o),t.writeByte(0);var r=i(2);t.writeByte(2);for(var e=0;255<r.length-e;)t.writeByte(255),t.writeBytes(r,e,255),e+=255;t.writeByte(r.length-e),t.writeBytes(r,e,r.length-e),t.writeByte(0),t.writeString(";")}},i=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,o=h(),i=0;i<r;i+=1)o.add(String.fromCharCode(i));o.add(String.fromCharCode(r)),o.add(String.fromCharCode(e));var a=p(),u=function(t){var e=t,n=0,o=0,r={write:function(t,r){if(t>>>r!=0)throw"length over";for(;8<=n+r;)e.writeByte(255&(t<<n|o)),r-=8-n,t>>>=8-n,n=o=0;o|=t<<n,n+=r},flush:function(){0<n&&e.writeByte(o)}};return r}(a);u.write(r,n);var f=0,c=String.fromCharCode(l[f]);for(f+=1;f<l.length;){var g=String.fromCharCode(l[f]);f+=1,o.contains(c+g)?c+=g:(u.write(o.indexOf(c),n),o.size()<4095&&(o.size()==1<<n&&(n+=1),o.add(c+g)),c=g)}return u.write(o.indexOf(c),n),u.write(e,n),u.flush(),a.toByteArray()},h=function(){var r={},e=0,n={add:function(t){if(n.contains(t))throw"dup key:"+t;r[t]=e,e+=1},size:function(){return e},indexOf:function(t){return r[t]},contains:function(t){return void 0!==r[t]}};return n};return e}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=p();n.write(a);for(var u=function(){function e(t){a+=String.fromCharCode(r(63&t))}var n=0,o=0,i=0,a="",t={},r=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return t.writeByte=function(t){for(n=n<<8|255&t,o+=8,i+=1;6<=o;)e(n>>>o-6),o-=6},t.flush=function(){if(0<o&&(e(n<<6-o),o=n=0),i%3!=0)for(var t=3-i%3,r=0;r<t;r+=1)a+="="},t.toString=function(){return a},t}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return i}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||57344<=n?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}(function(){return qrcode});
    return qrcode;
  })();

  function generateQRCodeSVG(text, size = 68) {
    const clean = String(text || "").trim();
    if (!clean) return "";
    try {
      const qr = createQRCode(0, "M");
      qr.addData(clean);
      qr.make();
      const count = qr.getModuleCount();
      const quiet = 2;
      const totalUnits = count + (quiet * 2);
      const cellSize = (size / totalUnits).toFixed(2);
      let rects = "";
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            const x = ((c + quiet) * cellSize);
            const y = ((r + quiet) * cellSize);
            rects += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" fill="#0f172a"/>`;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="batch-qrcode-svg" style="display:block;flex-shrink:0;" aria-label="QR Code for ${clean}">
      <rect width="${size}" height="${size}" fill="#ffffff"/>
      ${rects}
    </svg>`;
    } catch (err) {
      console.warn("QR Code generation error:", err);
      return "";
    }
  }

  // ── 3. PAPER PRESETS & DIMENSIONS ────────────────────────────────
  const PAPER_PRESETS = {
    a4: {
      id: 'a4',
      name: 'A4 Standard (210 × 297 mm)',
      shortName: 'A4',
      widthMm: 210,
      heightMm: 297,
      unit: 'mm',
      category: 'Sheet Paper',
      maxCapacity: {
        portrait: { shipping_label: { cols: 2, rows: 2, total: 4 }, invoice: { cols: 1, rows: 2, total: 2 }, packing_slip: { cols: 1, rows: 2, total: 2 }, compact_tag: { cols: 2, rows: 4, total: 8 } },
        landscape: { shipping_label: { cols: 3, rows: 2, total: 6 }, invoice: { cols: 2, rows: 1, total: 2 }, packing_slip: { cols: 2, rows: 1, total: 2 }, compact_tag: { cols: 4, rows: 2, total: 8 } }
      }
    },
    a5: {
      id: 'a5',
      name: 'A5 Half Sheet (148 × 210 mm)',
      shortName: 'A5',
      widthMm: 148,
      heightMm: 210,
      unit: 'mm',
      category: 'Sheet Paper',
      maxCapacity: {
        portrait: { shipping_label: { cols: 1, rows: 2, total: 2 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 2, rows: 2, total: 4 } },
        landscape: { shipping_label: { cols: 2, rows: 1, total: 2 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 2, rows: 2, total: 4 } }
      }
    },
    letter: {
      id: 'letter',
      name: 'US Letter (8.5 × 11 in / 216 × 279 mm)',
      shortName: 'Letter',
      widthMm: 215.9,
      heightMm: 279.4,
      unit: 'in',
      category: 'Sheet Paper',
      maxCapacity: {
        portrait: { shipping_label: { cols: 2, rows: 2, total: 4 }, invoice: { cols: 1, rows: 2, total: 2 }, packing_slip: { cols: 1, rows: 2, total: 2 }, compact_tag: { cols: 2, rows: 4, total: 8 } },
        landscape: { shipping_label: { cols: 3, rows: 2, total: 6 }, invoice: { cols: 2, rows: 1, total: 2 }, packing_slip: { cols: 2, rows: 1, total: 2 }, compact_tag: { cols: 4, rows: 2, total: 8 } }
      }
    },
    thermal4x6: {
      id: 'thermal4x6',
      name: 'Thermal 4" × 6" (102 × 152 mm - Standard Courier)',
      shortName: '4" × 6" Thermal',
      widthMm: 101.6,
      heightMm: 152.4,
      unit: 'in',
      category: 'Thermal Label',
      maxCapacity: {
        portrait: { shipping_label: { cols: 1, rows: 1, total: 1 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 1, rows: 2, total: 2 } },
        landscape: { shipping_label: { cols: 1, rows: 1, total: 1 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 2, rows: 1, total: 2 } }
      }
    },
    thermal4x4: {
      id: 'thermal4x4',
      name: 'Thermal 4" × 4" (102 × 102 mm - Square)',
      shortName: '4" × 4" Thermal',
      widthMm: 101.6,
      heightMm: 101.6,
      unit: 'in',
      category: 'Thermal Label',
      maxCapacity: {
        portrait: { shipping_label: { cols: 1, rows: 1, total: 1 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 1, rows: 2, total: 2 } },
        landscape: { shipping_label: { cols: 1, rows: 1, total: 1 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 2, rows: 1, total: 2 } }
      }
    },
    thermal3x2: {
      id: 'thermal3x2',
      name: 'Thermal 3" × 2" (76 × 51 mm - Compact Tag)',
      shortName: '3" × 2" Thermal',
      widthMm: 76.2,
      heightMm: 50.8,
      unit: 'in',
      category: 'Thermal Label',
      maxCapacity: {
        portrait: { shipping_label: { cols: 1, rows: 1, total: 1 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 1, rows: 1, total: 1 } },
        landscape: { shipping_label: { cols: 1, rows: 1, total: 1 }, invoice: { cols: 1, rows: 1, total: 1 }, packing_slip: { cols: 1, rows: 1, total: 1 }, compact_tag: { cols: 1, rows: 1, total: 1 } }
      }
    },
    custom: {
      id: 'custom',
      name: 'Custom Dimensions',
      shortName: 'Custom',
      widthMm: 210,
      heightMm: 297,
      unit: 'mm',
      category: 'Custom',
      maxCapacity: {
        portrait: { shipping_label: { cols: 2, rows: 2, total: 4 }, invoice: { cols: 1, rows: 2, total: 2 }, packing_slip: { cols: 1, rows: 2, total: 2 }, compact_tag: { cols: 2, rows: 4, total: 8 } },
        landscape: { shipping_label: { cols: 2, rows: 2, total: 4 }, invoice: { cols: 1, rows: 2, total: 2 }, packing_slip: { cols: 1, rows: 2, total: 2 }, compact_tag: { cols: 2, rows: 4, total: 8 } }
      }
    }
  };

  // ── 4. MARGIN PRESETS ────────────────────────────────────────────
  const MARGIN_PRESETS = {
    none: { id: 'none', label: 'Zero (0 mm - Thermal Roll)', valueMm: 0 },
    compact: { id: 'compact', label: 'Compact (5 mm - Max Space)', valueMm: 5 },
    standard: { id: 'standard', label: 'Standard (10 mm - Regular)', valueMm: 10 },
    generous: { id: 'generous', label: 'Generous (15 mm - Wide Margin)', valueMm: 15 }
  };

  // ── 5. DEFAULT STATE ─────────────────────────────────────────────
  const DEFAULT_STATE = {
    orderIdsInput: '',
    parsedIds: [],
    paperSize: 'a4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    margins: 'compact',
    packingMode: 'auto',
    customPerSheet: 4,
    cutGuides: 'dashed',
    templateType: 'shipping_label',
    
    // Content toggles
    showBarcode: true,
    showQrCode: true,
    showStoreLogo: true,
    showReturnAddress: true,
    returnAddress: 'Creative Souls 3D Studio\nB1, Technopark Industrial Hub\nNew Delhi, India - 110001\nPhone: +91 98765 43210\nsupport@creativesouls3d.com',
    showCustomerContact: true,
    showItemDetails: true,
    showPrices: true,
    showOrderNotes: true,
    showTimestamp: true,
    showFragileBadge: true,
    inkSaver: false,
    
    // UI view
    previewZoom: 100
  };

  // ── 6. SAMPLE / DEMO ORDERS GENERATOR ────────────────────────────
  function getSampleOrders() {
    return [
      {
        id: 'CS-100281',
        order_id: '#CS-100281',
        name: 'Aarav Sharma',
        email: 'aarav.sharma@example.com',
        phone: '+91 98201 54321',
        address: 'Flat 402, Sunshine Heights, 15th Main Road, Indiranagar, Bengaluru, Karnataka - 560038',
        fulfillment_type: 'delivery',
        pickup_location: '',
        status: 'Order Dispatched',
        timestamp: new Date(Date.now() - 3600000 * 24),
        items: [
          { name: 'Crystal Articulated Dragon', quantity: 1, price: 699, color: 'Silk Dual-Color Emerald Gold', size: 'Large (32cm)', customText: 'Special Gift Box' },
          { name: 'Cyberpunk Keycap Set (4-pack)', quantity: 2, price: 299, color: 'Matte Obsidian Black', size: 'Cherry MX Compatible' }
        ],
        item_total: 1297,
        delivery_charge: 50,
        discount: 100,
        total: 1247,
        payment_method: 'Prepaid (UPI / Card)',
        payment_status: 'Paid',
        order_note: 'Please pack carefully, it is a birthday present!',
        tracking_number: 'DEL984572910IN',
        courier_name: 'Delhivery Surface'
      },
      {
        id: 'CS-100282',
        order_id: '#CS-100282',
        name: 'Priya Iyer',
        email: 'priya.iyer@example.com',
        phone: '+91 94451 88990',
        address: 'B-12, Green Glen Layout, Bellandur Outer Ring Road, Bengaluru, Karnataka - 560103',
        fulfillment_type: 'delivery',
        pickup_location: '',
        status: 'Printing Product',
        timestamp: new Date(Date.now() - 3600000 * 12),
        items: [
          { name: 'Customized Curved Lithophane Lamp', quantity: 1, price: 1199, color: 'Warm White PLA+', size: '150mm Curved Base', customText: 'Photo: Family Trip 2026' }
        ],
        item_total: 1199,
        delivery_charge: 0,
        discount: 0,
        total: 1199,
        payment_method: 'Prepaid (Razorpay UPI)',
        payment_status: 'Paid',
        order_note: 'Include LED night base with warm white toggle.',
        tracking_number: 'BLU76512389IN',
        courier_name: 'BlueDart Air'
      },
      {
        id: 'CS-100283',
        order_id: '#CS-100283',
        name: 'Rohan Deshmukh',
        email: 'rohan.deshmukh@example.com',
        phone: '+91 97632 11445',
        address: 'Plot 88, Model Colony, Shivajinagar, Pune, Maharashtra - 411016',
        fulfillment_type: 'delivery',
        pickup_location: '',
        status: 'Order Placed',
        timestamp: new Date(Date.now() - 3600000 * 6),
        items: [
          { name: 'Geometric Low-Poly Planter', quantity: 2, price: 349, color: 'Marble Stone Finish', size: 'Medium (12cm)' },
          { name: 'Mini Astronaut Phone Stand', quantity: 1, price: 199, color: 'Gloss White / Gold Visor', size: 'Standard' }
        ],
        item_total: 897,
        delivery_charge: 60,
        discount: 50,
        total: 907,
        payment_method: 'Cash On Delivery (COD)',
        payment_status: 'COD Pending',
        order_note: 'Call before delivery.',
        tracking_number: 'EXP6621903IN',
        courier_name: 'Express Parcel'
      },
      {
        id: 'CS-100284',
        order_id: '#CS-100284',
        name: 'Kavita Verma',
        email: 'kavita.v@example.com',
        phone: '+91 91122 33445',
        address: 'Flat 12A, Orchid Greens, Sector 45, Gurugram, Haryana - 122003',
        fulfillment_type: 'delivery',
        pickup_location: '',
        status: 'Ready for Pickup',
        timestamp: new Date(Date.now() - 3600000 * 2),
        items: [
          { name: 'Infinity Cube Fidget Toy', quantity: 3, price: 149, color: 'Rainbow Gradient Silk', size: 'Pocket Size' }
        ],
        item_total: 447,
        delivery_charge: 40,
        discount: 0,
        total: 487,
        payment_method: 'Prepaid (UPI)',
        payment_status: 'Paid',
        order_note: '',
        tracking_number: 'DEL12348765IN',
        courier_name: 'Delhivery Surface'
      }
    ];
  }

  // ── 7. ORDER ID PARSING & EXTRACTION ─────────────────────────────
  function parseOrderIds(rawInput) {
    if (!rawInput || typeof rawInput !== 'string') {
      return { ids: [], duplicatesRemoved: 0, totalEntered: 0 };
    }
    const tokens = rawInput
      .split(/[\n,;\t\r]+|\s+/)
      .map(token => token.trim())
      .filter(Boolean);

    const seen = new Set();
    const ids = [];
    let duplicatesRemoved = 0;

    for (const token of tokens) {
      const clean = token.replace(/\s+/g, ' ');
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ids.push(clean);
      } else {
        duplicatesRemoved++;
      }
    }

    return {
      ids,
      duplicatesRemoved,
      totalEntered: tokens.length
    };
  }

  // ── 8. NORMALIZATION OF FIRESTORE DOCUMENTS ──────────────────────
  function normalizeOrderDoc(docOrData, fallbackId = '') {
    if (!docOrData) return null;
    const d = docOrData.data ? docOrData.data() : docOrData;
    const docId = docOrData.id || fallbackId || d.order_id || 'ORDER';
    const rawId = d.order_id || docId;
    const displayId = String(rawId).startsWith('#') ? String(rawId) : `#${rawId}`;

    const rawItems = Array.isArray(d.items) ? d.items : [];
    const normalizedItems = rawItems.map(item => ({
      name: item.productName || item.name || item.title || '3D Printed Model',
      quantity: Number(item.quantity ?? item.qty ?? 1),
      price: Number(item.price ?? item.unit_price ?? 0),
      color: item.colour || item.color || item.variant_color || '',
      size: item.size || item.variant_size || '',
      customText: item.customization || item.customText || item.custom_text || '',
      imageUrl: item.imageUrl || ''
    }));

    const itemTotal = Number(d.item_total ?? normalizedItems.reduce((acc, it) => acc + (it.price * it.quantity), 0));
    const deliveryCharge = Number(d.delivery_charge ?? d.shipping_fee ?? 0);
    const discount = Number(d.discount ?? 0);
    const grandTotal = Number(d.total ?? (itemTotal + deliveryCharge - discount));

    const customerName = d.name || d.customer_name || d.shipping_name || (d.email ? d.email.split('@')[0] : 'Valued Customer');
    const address = d.address || d.shipping_address || (d.pickup_location ? `Studio Pickup: ${d.pickup_location}` : 'No shipping address provided');
    const phone = d.phone || d.phone_number || d.customer_phone || '';
    const email = d.email || d.user_email || d.customer_email || '';

    const paymentMethod = d.payment_method || d.payment_ref || (d.payment_status ? d.payment_status : 'Online / Prepaid');
    const isCod = String(paymentMethod).toLowerCase().includes('cod') || String(paymentMethod).toLowerCase().includes('cash');
    const paymentStatus = d.payment_status || (isCod ? 'COD Pending' : 'Paid');

    return {
      id: docId,
      order_id: displayId,
      name: customerName,
      email: email,
      phone: phone,
      address: address,
      fulfillment_type: d.fulfillment_type || (d.pickup_location ? 'pickup' : 'delivery'),
      pickup_location: d.pickup_location || '',
      items: normalizedItems,
      item_total: itemTotal,
      delivery_charge: deliveryCharge,
      discount: discount,
      total: grandTotal,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      order_note: d.order_note || d.notes || d.note || '',
      tracking_number: d.tracking_number || d.courier_tracking_url || '',
      courier_name: d.courier_name || d.courier || '',
      status: d.status || 'Order Placed',
      timestamp: d.timestamp || new Date()
    };
  }

  // ── 9. DYNAMIC ASYNC ORDER LOOKUP WITH FIRESTORE & CACHE ─────────
  const ordersCache = new Map();

  async function lookupOrderById(queryId) {
    if (!queryId) return null;
    const raw = String(queryId).trim();
    const cleanNoHash = raw.replace(/^#/, '').trim();
    const lowerNoHash = cleanNoHash.toLowerCase();
    const cleanDigits = raw.replace(/\D/g, '');

    // 1. Check local in-memory cache
    if (ordersCache.has(raw)) return ordersCache.get(raw);
    if (ordersCache.has(cleanNoHash)) return ordersCache.get(cleanNoHash);
    if (ordersCache.has(lowerNoHash)) return ordersCache.get(lowerNoHash);

    // 2. Check window.findOrderById or window.orderDocuments from admin.js
    if (typeof window !== 'undefined') {
      if (typeof window.findOrderById === 'function') {
        const match = window.findOrderById(raw);
        if (match) {
          const normalized = normalizeOrderDoc(match, raw);
          ordersCache.set(raw, normalized);
          ordersCache.set(cleanNoHash, normalized);
          return normalized;
        }
      }

      const docs = window.orderDocuments || [];
      for (const doc of docs) {
        const d = doc.data ? doc.data() : doc;
        const dDocId = String(doc.id || '').trim();
        const dOrderId = String(d.order_id || '').trim();
        const dDocClean = dDocId.replace(/^#/, '').trim().toLowerCase();
        const dOrderClean = dOrderId.replace(/^#/, '').trim().toLowerCase();

        if (dDocClean === lowerNoHash || dOrderClean === lowerNoHash ||
            (cleanDigits && (dDocId.replace(/\D/g, '') === cleanDigits || dOrderId.replace(/\D/g, '') === cleanDigits))) {
          const normalized = normalizeOrderDoc(doc, raw);
          ordersCache.set(raw, normalized);
          ordersCache.set(cleanNoHash, normalized);
          return normalized;
        }
      }
    }

    // 3. Check demo / sample orders
    const samples = getSampleOrders();
    for (const s of samples) {
      const sId = String(s.order_id || s.id).replace(/^#/, '').trim().toLowerCase();
      if (sId === lowerNoHash || (cleanDigits && sId.replace(/\D/g, '') === cleanDigits)) {
        const normalized = normalizeOrderDoc(s, raw);
        ordersCache.set(raw, normalized);
        return normalized;
      }
    }

    // 4. Actively query Firestore database if available
    if (typeof window !== 'undefined' && window.firebase?.firestore) {
      try {
        const db = firebase.firestore();

        // 4a. Direct document lookup by doc ID
        const candidates = [raw, cleanNoHash, '#' + cleanNoHash];
        for (const cand of candidates) {
          if (!cand) continue;
          try {
            const snap = await db.collection('orders').doc(cand).get();
            if (snap.exists) {
              const normalized = normalizeOrderDoc(snap, raw);
              ordersCache.set(raw, normalized);
              ordersCache.set(cleanNoHash, normalized);
              return normalized;
            }
          } catch (e) {
            console.warn('Doc lookup error:', e);
          }
        }

        // 4b. Query by "order_id" field
        for (const cand of candidates) {
          if (!cand) continue;
          try {
            const qSnap = await db.collection('orders').where('order_id', '==', cand).limit(1).get();
            if (!qSnap.empty) {
              const snap = qSnap.docs[0];
              const normalized = normalizeOrderDoc(snap, raw);
              ordersCache.set(raw, normalized);
              ordersCache.set(cleanNoHash, normalized);
              return normalized;
            }
          } catch (e) {
            console.warn('Query lookup error:', e);
          }
        }
      } catch (err) {
        console.warn('Firestore lookup error:', err);
      }
    }

    return null;
  }

  // ── 10. AUTO-PACKING & CAPACITY CALCULATION ───────────────────────
  function calculatePacking(options) {
    const {
      paperSize = 'a4',
      orientation = 'portrait',
      templateType = 'shipping_label',
      packingMode = 'auto',
      customPerSheet = 4,
      totalOrders = 0
    } = options;

    const preset = PAPER_PRESETS[paperSize] || PAPER_PRESETS.a4;
    const effOrientation = orientation === 'auto' ? 'portrait' : orientation;
    const capacityInfo = preset.maxCapacity?.[effOrientation]?.[templateType] || { cols: 2, rows: 2, total: 4 };

    let cols = 1;
    let rows = 1;
    let slipsPerSheet = 1;

    if (packingMode === 'single') {
      cols = 1;
      rows = 1;
      slipsPerSheet = 1;
    } else if (packingMode === 'custom') {
      slipsPerSheet = Math.max(1, parseInt(customPerSheet, 10) || 1);
      if (slipsPerSheet === 1) { cols = 1; rows = 1; }
      else if (slipsPerSheet === 2) {
        if (effOrientation === 'landscape') { cols = 2; rows = 1; }
        else { cols = 1; rows = 2; }
      }
      else if (slipsPerSheet === 4) { cols = 2; rows = 2; }
      else if (slipsPerSheet === 6) {
        if (effOrientation === 'landscape') { cols = 3; rows = 2; }
        else { cols = 2; rows = 3; }
      }
      else if (slipsPerSheet === 8) {
        if (effOrientation === 'landscape') { cols = 4; rows = 2; }
        else { cols = 2; rows = 4; }
      }
      else { cols = 2; rows = Math.ceil(slipsPerSheet / 2); }
    } else {
      cols = capacityInfo.cols;
      rows = capacityInfo.rows;
      slipsPerSheet = capacityInfo.total;
    }

    const totalSheets = totalOrders > 0 ? Math.ceil(totalOrders / slipsPerSheet) : 0;

    return {
      cols,
      rows,
      slipsPerSheet,
      totalSheets,
      paperPreset: preset,
      orientation: effOrientation
    };
  }

  // ── 11. SLIP HTML TEMPLATES ──────────────────────────────────────
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function formatDate(val) {
    if (!val) return 'N/A';
    try {
      const d = val?.toDate?.() ? val.toDate() : (val instanceof Date ? val : new Date(val));
      return isNaN(d.getTime()) ? String(val) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return String(val);
    }
  }

  function renderSlipHTML(order, state, index, total) {
    const {
      templateType = 'shipping_label',
      showBarcode = true,
      showQrCode = true,
      showStoreLogo = true,
      showReturnAddress = true,
      returnAddress = '',
      showCustomerContact = true,
      showItemDetails = true,
      showPrices = true,
      showOrderNotes = true,
      showTimestamp = true,
      showFragileBadge = true,
      inkSaver = false
    } = state;

    const rawId = order.order_id || order.id || `#CS-${index + 1}`;
    const displayId = String(rawId).startsWith('#') ? rawId : `#${rawId}`;
    const cleanBarcodeId = String(rawId).replace(/[^A-Za-z0-9_-]/g, '');
    const barcodeSVG = showBarcode ? generateBarcodeSVG(cleanBarcodeId || 'ORDER', 42, 1.8) : '';
    const trackingUrl = `https://creativesouls3d.github.io/order-details.html?id=${encodeURIComponent(String(displayId).replace(/^#/, ''))}`;
    const qrSVG = showQrCode ? generateQRCodeSVG(trackingUrl, 68) : '';

    const items = Array.isArray(order.items) ? order.items : [];
    const itemCount = items.reduce((sum, item) => sum + (Number(item.quantity || item.qty) || 1), 0);
    const orderTotal = Number(order.total ?? order.item_total ?? 0);
    const paymentStatus = order.payment_status || (order.payment_method?.toLowerCase().includes('cod') ? 'COD' : 'Paid');
    const isPaid = paymentStatus.toLowerCase().includes('paid');

    const customerName = order.name || order.customer_name || 'Valued Customer';
    const address = order.address || order.shipping_address || 'No address provided';
    const phone = order.phone || order.phone_number || '';
    const email = order.email || '';

    // Notice banner if order was simulated / not found in DB
    const missingNotice = order.isMissing ? `
      <div style="background:#fee2e2;border:1px solid #fecaca;color:#991b1b;padding:4px 8px;border-radius:4px;font-size:0.72rem;font-weight:700;margin-bottom:6px;">
        ⚠️ Order "${escapeHtml(displayId)}" was not found in Firestore. Verify order number.
      </div>
    ` : '';

    // ── TEMPLATE A: SHIPPING LABEL & DISPATCH SLIP ─────────────────
    if (templateType === 'shipping_label') {
      return `
        <div class="batch-slip batch-slip-shipping ${inkSaver ? 'ink-saver' : ''}">
          ${missingNotice}
          <!-- Slip Header -->
          <div class="batch-slip-header">
            <div class="batch-slip-brand">
              ${showStoreLogo ? `
                <img src="logo_creativesouls.jpg" alt="Creative Souls 3D" class="batch-slip-logo" onerror="this.style.display='none'"/>
                <div class="batch-slip-brand-text">
                  <strong>Creative Souls 3D</strong>
                  <span>Custom 3D Printing &amp; Design Studio</span>
                </div>
              ` : `
                <strong>Creative Souls 3D</strong>
              `}
            </div>
            <div class="batch-slip-meta">
              <span class="batch-badge-doc">DISPATCH SLIP</span>
              ${showTimestamp ? `<span class="batch-slip-date">${formatDate(order.timestamp)}</span>` : ''}
            </div>
          </div>

          <!-- Order ID & Barcode Banner -->
          <div class="batch-slip-id-banner">
            <div class="batch-slip-id-col">
              <span class="batch-label-sub">ORDER IDENTIFIER</span>
              <h2 class="batch-order-id">${escapeHtml(displayId)}</h2>
              <div class="batch-badges-row">
                <span class="batch-badge ${order.fulfillment_type === 'pickup' ? 'badge-pickup' : 'badge-delivery'}">
                  ${order.fulfillment_type === 'pickup' ? '📍 STORE PICKUP' : '🚚 HOME DELIVERY'}
                </span>
                ${showPrices ? `
                  <span class="batch-badge ${isPaid ? 'badge-paid' : 'badge-cod'}">
                    ${isPaid ? 'PAID' : `COD: ${formatMoney(orderTotal)}`}
                  </span>
                ` : ''}
              </div>
            </div>
            ${showBarcode ? `
              <div class="batch-slip-barcode-wrap">
                ${barcodeSVG}
              </div>
            ` : ''}
            ${showQrCode ? `
              <div class="batch-slip-qr-wrap" title="Scan to track order online">
                ${qrSVG}
                <span class="batch-qr-caption">Track Online</span>
              </div>
            ` : ''}
          </div>

          <!-- Dual Address Grid (Ship To / Return Address) -->
          <div class="batch-slip-address-grid">
            <div class="batch-address-box deliver-to">
              <div class="batch-box-title">DELIVER TO:</div>
              <div class="batch-customer-name">${escapeHtml(customerName)}</div>
              <div class="batch-customer-address">${escapeHtml(address)}</div>
              ${showCustomerContact && (phone || email) ? `
                <div class="batch-customer-contact">
                  ${phone ? `<span>📞 <strong>${escapeHtml(phone)}</strong></span>` : ''}
                  ${email ? `<span>✉️ ${escapeHtml(email)}</span>` : ''}
                </div>
              ` : ''}
            </div>

            ${showReturnAddress ? `
              <div class="batch-address-box return-from">
                <div class="batch-box-title">FROM (RETURN SENDER):</div>
                <div class="batch-return-body">${escapeHtml(returnAddress).replace(/\n/g, '<br/>')}</div>
              </div>
            ` : ''}
          </div>

          <!-- Items Snippet -->
          ${showItemDetails && items.length > 0 ? `
            <div class="batch-slip-items-summary">
              <div class="batch-items-header">
                <span>PACKAGE CONTENTS (${itemCount} item${itemCount === 1 ? '' : 's'})</span>
                ${showPrices ? `<span>TOTAL: ${formatMoney(orderTotal)}</span>` : ''}
              </div>
              <div class="batch-items-list-compact">
                ${items.slice(0, 3).map(it => `
                  <div class="batch-item-row-compact">
                    <span class="batch-item-qty">${Number(it.quantity || it.qty || 1)}×</span>
                    <span class="batch-item-title">${escapeHtml(it.name || it.productName || '3D Printed Model')}</span>
                    ${it.color ? `<span class="batch-item-pill">${escapeHtml(it.color)}</span>` : ''}
                    ${it.size ? `<span class="batch-item-pill">${escapeHtml(it.size)}</span>` : ''}
                  </div>
                `).join('')}
                ${items.length > 3 ? `<div class="batch-item-more">+ ${items.length - 3} more items in package</div>` : ''}
              </div>
            </div>
          ` : ''}

          <!-- Order Note -->
          ${showOrderNotes && order.order_note ? `
            <div class="batch-slip-note">
              <strong>Order Note:</strong> ${escapeHtml(order.order_note)}
            </div>
          ` : ''}

          <!-- Footer & Fragile Badge -->
          <div class="batch-slip-footer">
            ${showFragileBadge ? `
              <div class="batch-fragile-alert">
                <span class="batch-fragile-icon">⚠️</span>
                <span><strong>FRAGILE:</strong> 3D Printed Precision Parts · Handle With Care</span>
              </div>
            ` : `<div></div>`}
            <div class="batch-tracking-ref">
              ${order.tracking_number ? `Tracking: <strong>${escapeHtml(order.tracking_number)}</strong> (${escapeHtml(order.courier_name || 'Courier')})` : `Order: ${escapeHtml(displayId)}`}
            </div>
          </div>
        </div>
      `;
    }

    // ── TEMPLATE B: DETAILED INVOICE / CUSTOMER BILL ───────────
    if (templateType === 'invoice') {
      return `
        <div class="batch-slip batch-slip-invoice ${inkSaver ? 'ink-saver' : ''}">
          ${missingNotice}
          <!-- Invoice Header -->
          <div class="batch-invoice-hdr">
            <div class="batch-inv-brand">
              ${showStoreLogo ? `<img src="logo_creativesouls.jpg" alt="Logo" class="batch-inv-logo" onerror="this.style.display='none'"/>` : ''}
              <div>
                <h1 class="batch-inv-title">Creative Souls 3D</h1>
                <p class="batch-inv-subtitle">Custom 3D Printing, Prototyping &amp; Creative Gifts</p>
                <div class="batch-inv-from">${escapeHtml(returnAddress).replace(/\n/g, ' · ')}</div>
              </div>
            </div>
            <div class="batch-inv-doc-info">
              <h2 class="batch-inv-heading">INVOICE</h2>
              <div class="batch-inv-meta-grid">
                <span>Invoice / Order:</span><strong>${escapeHtml(displayId)}</strong>
                <span>Date:</span><strong>${formatDate(order.timestamp)}</strong>
                <span>Payment:</span><strong>${escapeHtml(paymentStatus)}</strong>
                <span>Fulfillment:</span><strong>${order.fulfillment_type === 'pickup' ? 'Studio Pickup' : 'Courier Delivery'}</strong>
              </div>
            </div>
          </div>

          <!-- Customer Details & Barcode Row -->
          <div class="batch-inv-customer-bar">
            <div class="batch-inv-billto">
              <span class="batch-label-sub">BILLED &amp; DELIVERED TO:</span>
              <strong class="batch-inv-cname">${escapeHtml(customerName)}</strong>
              <div class="batch-inv-caddr">${escapeHtml(address)}</div>
              ${showCustomerContact ? `<div class="batch-inv-contact">${[phone, email].filter(Boolean).map(escapeHtml).join(' | ')}</div>` : ''}
            </div>
            ${showBarcode || showQrCode ? `
              <div class="batch-inv-codes">
                ${showBarcode ? barcodeSVG : ''}
                ${showQrCode ? qrSVG : ''}
              </div>
            ` : ''}
          </div>

          <!-- Itemized Table -->
          <table class="batch-inv-table">
            <thead>
              <tr>
                <th style="width:40px;">#</th>
                <th>Item Description</th>
                <th style="width:60px;text-align:center;">Qty</th>
                ${showPrices ? `
                  <th style="width:90px;text-align:right;">Unit Price</th>
                  <th style="width:100px;text-align:right;">Total</th>
                ` : ''}
              </tr>
            </thead>
            <tbody>
              ${items.length > 0 ? items.map((it, i) => {
                const qty = Number(it.quantity || it.qty || 1);
                const price = Number(it.price || 0);
                const lineTotal = qty * price;
                return `
                  <tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td>
                      <strong>${escapeHtml(it.name || it.productName || 'Custom 3D Print')}</strong>
                      ${it.color || it.size || it.customText ? `
                        <div class="batch-item-spec">
                          ${[it.color ? `Color: ${it.color}` : '', it.size ? `Size: ${it.size}` : '', it.customText ? `Customization: "${it.customText}"` : ''].filter(Boolean).map(escapeHtml).join(' · ')}
                        </div>
                      ` : ''}
                    </td>
                    <td style="text-align:center;">${qty}</td>
                    ${showPrices ? `
                      <td style="text-align:right;">${formatMoney(price)}</td>
                      <td style="text-align:right;">${formatMoney(lineTotal)}</td>
                    ` : ''}
                  </tr>
                `;
              }).join('') : `
                <tr><td colspan="5" style="text-align:center;padding:12px;">Standard Order Package</td></tr>
              `}
            </tbody>
            ${showPrices ? `
              <tfoot>
                <tr>
                  <td colspan="3" class="batch-inv-calc-label">Subtotal:</td>
                  <td colspan="2" class="batch-inv-calc-val">${formatMoney(order.item_total || orderTotal)}</td>
                </tr>
                ${Number(order.delivery_charge || 0) > 0 ? `
                  <tr>
                    <td colspan="3" class="batch-inv-calc-label">Delivery &amp; Packaging:</td>
                    <td colspan="2" class="batch-inv-calc-val">${formatMoney(order.delivery_charge)}</td>
                  </tr>
                ` : ''}
                ${Number(order.discount || 0) > 0 ? `
                  <tr>
                    <td colspan="3" class="batch-inv-calc-label">Discount:</td>
                    <td colspan="2" class="batch-inv-calc-val" style="color:#059669;">- ${formatMoney(order.discount)}</td>
                  </tr>
                ` : ''}
                <tr class="batch-inv-grand-total">
                  <td colspan="3" class="batch-inv-calc-label">GRAND TOTAL:</td>
                  <td colspan="2" class="batch-inv-calc-val">${formatMoney(orderTotal)}</td>
                </tr>
              </tfoot>
            ` : ''}
          </table>

          ${showOrderNotes && order.order_note ? `
            <div class="batch-slip-note">
              <strong>Instructions:</strong> ${escapeHtml(order.order_note)}
            </div>
          ` : ''}

          <!-- Footer terms -->
          <div class="batch-inv-footer">
            <p>Thank you for choosing Creative Souls 3D! Each piece is crafted with high-precision additive manufacturing.</p>
            <span>Authorized Signatory / Creative Souls 3D</span>
          </div>
        </div>
      `;
    }

    // ── TEMPLATE C: WAREHOUSE PACKING / PICK SLIP ───────────────────
    if (templateType === 'packing_slip') {
      return `
        <div class="batch-slip batch-slip-packing ${inkSaver ? 'ink-saver' : ''}">
          ${missingNotice}
          <!-- Header -->
          <div class="batch-pack-header">
            <div>
              <span class="batch-label-sub">WAREHOUSE FULFILLMENT &amp; PICK SLIP</span>
              <h2 class="batch-pack-order">${escapeHtml(displayId)}</h2>
              <div class="batch-pack-cust">
                <strong>${escapeHtml(customerName)}</strong> · ${escapeHtml(order.fulfillment_type === 'pickup' ? 'Studio Pickup' : 'Courier Dispatch')}
              </div>
            </div>
            ${showBarcode ? `<div class="batch-pack-barcode">${barcodeSVG}</div>` : ''}
          </div>

          <!-- Items Checklist -->
          <div class="batch-pack-body">
            <div class="batch-pack-items-title">ITEMS TO PACK (${itemCount} total units):</div>
            <table class="batch-pack-table">
              <thead>
                <tr>
                  <th style="width:36px;text-align:center;">[✓]</th>
                  <th style="width:60px;text-align:center;">Qty</th>
                  <th>Product Specification &amp; Customizations</th>
                  <th style="width:100px;text-align:center;">Verified</th>
                </tr>
              </thead>
              <tbody>
                ${items.map((it) => `
                  <tr>
                    <td style="text-align:center;"><div class="batch-check-box"></div></td>
                    <td style="text-align:center;font-size:1.1rem;font-weight:700;">${Number(it.quantity || it.qty || 1)}×</td>
                    <td>
                      <div class="batch-pack-pname">${escapeHtml(it.name || it.productName || '3D Model')}</div>
                      <div class="batch-pack-specs">
                        ${[it.color ? `🎨 Color: <strong>${it.color}</strong>` : '', it.size ? `📐 Size: <strong>${it.size}</strong>` : '', it.customText ? `✍️ Custom: "${it.customText}"` : ''].filter(Boolean).join(' | ')}
                      </div>
                    </td>
                    <td style="text-align:center;color:#64748b;font-size:0.75rem;">[  ] QC OK</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          ${showOrderNotes && order.order_note ? `
            <div class="batch-slip-note">
              <strong>Warehouse Note:</strong> ${escapeHtml(order.order_note)}
            </div>
          ` : ''}

          <!-- QA Verification Footer -->
          <div class="batch-pack-qa-footer">
            <div class="batch-qa-step"><span class="batch-check-box"></span> Print Inspected</div>
            <div class="batch-qa-step"><span class="batch-check-box"></span> Cleaned &amp; Deburred</div>
            <div class="batch-qa-step"><span class="batch-check-box"></span> Bubble Wrapped</div>
            <div class="batch-qa-step"><span class="batch-check-box"></span> Shipping Label Attached</div>
            <div class="batch-qa-sign">Packer Sign: _______________</div>
          </div>
        </div>
      `;
    }

    // ── TEMPLATE D: COMPACT PARCEL TAG / STICKY LABEL ──────────────
    return `
      <div class="batch-slip batch-slip-compact ${inkSaver ? 'ink-saver' : ''}">
        ${missingNotice}
        <div class="batch-compact-hdr">
          <strong>Creative Souls 3D</strong>
          <span class="batch-compact-badge">${escapeHtml(displayId)}</span>
        </div>
        ${showBarcode ? `<div class="batch-compact-barcode">${barcodeSVG}</div>` : ''}
        <div class="batch-compact-deliver">
          <div class="batch-compact-to">DELIVER TO:</div>
          <strong class="batch-compact-name">${escapeHtml(customerName)}</strong>
          <div class="batch-compact-addr">${escapeHtml(address)}</div>
          ${showCustomerContact && phone ? `<div class="batch-compact-phone">📞 ${escapeHtml(phone)}</div>` : ''}
        </div>
        <div class="batch-compact-footer">
          <span>Contents: ${itemCount} custom 3D item${itemCount === 1 ? '' : 's'}</span>
          ${showPrices ? `<span>${formatMoney(orderTotal)}</span>` : ''}
        </div>
      </div>
    `;
  }

  // ── 12. MULTI-SHEET CONTAINER RENDERER ───────────────────────────
  function renderAllSheetsHTML(orders, state) {
    if (!orders || orders.length === 0) {
      return `
        <div class="batch-empty-preview">
          <div class="batch-empty-icon">🖨️</div>
          <h3>No Orders Selected for Printing</h3>
          <p>Enter Order IDs in the left panel (comma-separated or new lines), or click <strong>"Load Demo Orders"</strong> to test the layout presets.</p>
        </div>
      `;
    }

    const packing = calculatePacking({
      paperSize: state.paperSize,
      orientation: state.orientation,
      templateType: state.templateType,
      packingMode: state.packingMode,
      customPerSheet: state.customPerSheet,
      totalOrders: orders.length
    });

    const { cols, rows, slipsPerSheet, totalSheets, paperPreset, orientation } = packing;
    const marginPreset = MARGIN_PRESETS[state.margins] || MARGIN_PRESETS.compact;
    const marginMm = marginPreset.valueMm;

    let sheetWidthMm = paperPreset.widthMm;
    let sheetHeightMm = paperPreset.heightMm;
    if (orientation === 'landscape' && sheetWidthMm < sheetHeightMm) {
      const temp = sheetWidthMm;
      sheetWidthMm = sheetHeightMm;
      sheetHeightMm = temp;
    } else if (orientation === 'portrait' && sheetWidthMm > sheetHeightMm) {
      const temp = sheetWidthMm;
      sheetWidthMm = sheetHeightMm;
      sheetHeightMm = temp;
    }

    const sheets = [];
    for (let i = 0; i < orders.length; i += slipsPerSheet) {
      sheets.push(orders.slice(i, i + slipsPerSheet));
    }

    let sheetsHTML = '';
    sheets.forEach((sheetOrders, sheetIndex) => {
      const sheetNum = sheetIndex + 1;
      const totalSlipsOnThisSheet = sheetOrders.length;

      const cellsHTML = sheetOrders.map((order, slipIdx) => {
        const slipHTML = renderSlipHTML(order, state, sheetIndex * slipsPerSheet + slipIdx, orders.length);
        return `
          <div class="batch-sheet-cell ${state.cutGuides !== 'none' ? `cut-guide-${state.cutGuides}` : ''}">
            ${slipHTML}
          </div>
        `;
      }).join('');

      sheetsHTML += `
        <div class="batch-preview-sheet-wrap" data-sheet-index="${sheetIndex}">
          <div class="batch-sheet-header-pill">
            <span>Page ${sheetNum} of ${totalSheets}</span>
            <span>·</span>
            <span>${totalSlipsOnThisSheet} order${totalSlipsOnThisSheet === 1 ? '' : 's'}</span>
            <span>·</span>
            <span>${paperPreset.shortName} (${orientation})</span>
          </div>

          <div class="batch-virtual-sheet" style="--sheet-w:${sheetWidthMm}mm; --sheet-h:${sheetHeightMm}mm; --sheet-margin:${marginMm}mm; --grid-cols:${cols}; --grid-rows:${rows};" data-paper="${paperPreset.id}">
            <div class="batch-sheet-grid">
              ${cellsHTML}
            </div>
          </div>
        </div>
      `;
    });

    return sheetsHTML;
  }

  // ── 13. DYNAMIC PRINT STYLESHEET INJECTION ────────────────────────
  function updatePrintStylesheet(state) {
    if (typeof document === 'undefined') return;
    let styleEl = document.getElementById('batch-print-dynamic-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'batch-print-dynamic-page-style';
      document.head.appendChild(styleEl);
    }

    const preset = PAPER_PRESETS[state.paperSize] || PAPER_PRESETS.a4;
    const marginPreset = MARGIN_PRESETS[state.margins] || MARGIN_PRESETS.compact;
    const marginMm = marginPreset.valueMm;

    let widthMm = preset.widthMm;
    let heightMm = preset.heightMm;
    if (state.paperSize === 'custom') {
      widthMm = Math.max(20, parseFloat(state.customWidthMm) || 210);
      heightMm = Math.max(20, parseFloat(state.customHeightMm) || 297);
    }
    const orientation = state.orientation === 'auto' ? 'portrait' : state.orientation;

    if (orientation === 'landscape' && widthMm < heightMm) {
      const temp = widthMm;
      widthMm = heightMm;
      heightMm = temp;
    } else if (orientation === 'portrait' && widthMm > heightMm) {
      const temp = widthMm;
      widthMm = heightMm;
      heightMm = temp;
    }

    styleEl.textContent = `
      @media print {
        @page {
          size: ${widthMm}mm ${heightMm}mm;
          margin: 0mm;
        }
        body {
          margin: 0 !important;
          padding: 0 !important;
        }
        .batch-virtual-sheet {
          width: ${widthMm}mm !important;
          height: ${heightMm}mm !important;
          max-height: ${heightMm}mm !important;
          padding: ${marginMm}mm !important;
        }
      }
    `;
  }

  // ── 14. CONTROLLER & DOM INITIALIZATION ──────────────────────────
  let state = { ...DEFAULT_STATE };
  let activeOrders = [];
  let isInitialized = false;
  let debounceTimer = null;
  let currentLookupRequestId = 0;
  let addressSaveTimer = null;

  // Persist & restore the return address from localStorage & Firestore
  const RETURN_ADDRESS_STORAGE_KEY = 'cs3d_batch_return_address';

  function showAddressSavedFeedback() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('batch-address-saved-indicator');
    if (el) {
      el.style.opacity = '1';
      setTimeout(() => {
        el.style.opacity = '0';
      }, 2000);
    }
  }

  function loadSavedReturnAddress() {
    try {
      const saved = localStorage.getItem(RETURN_ADDRESS_STORAGE_KEY);
      if (saved !== null && saved.trim() !== '') {
        state.returnAddress = saved;
      }
    } catch (e) { /* localStorage unavailable */ }

    // If Firestore is available, attempt to sync from settings/batch_print
    if (typeof window !== 'undefined' && window.firebase?.firestore) {
      try {
        firebase.firestore().collection('settings').doc('batch_print').get().then(snap => {
          if (snap.exists && snap.data()?.returnAddress) {
            const firestoreAddr = String(snap.data().returnAddress).trim();
            if (firestoreAddr) {
              state.returnAddress = firestoreAddr;
              try { localStorage.setItem(RETURN_ADDRESS_STORAGE_KEY, firestoreAddr); } catch (_) {}
              const retAddressEl = document.getElementById('batch-return-address-input');
              if (retAddressEl && document.activeElement !== retAddressEl) {
                retAddressEl.value = firestoreAddr;
                rebuildPreview();
              }
            }
          }
        }).catch(() => {});
      } catch (_) {}
    }
  }

  function saveReturnAddress(address) {
    try {
      localStorage.setItem(RETURN_ADDRESS_STORAGE_KEY, address);
    } catch (e) { /* localStorage unavailable */ }

    showAddressSavedFeedback();

    if (typeof window !== 'undefined' && window.firebase?.firestore) {
      try {
        firebase.firestore().collection('settings').doc('batch_print').set({
          returnAddress: address,
          last_updated_at: firebase.firestore.FieldValue?.serverTimestamp?.() || new Date()
        }, { merge: true }).catch(err => {
          console.warn('Firestore address sync notice:', err);
        });
      } catch (_) {}
    }
  }

  function init() {
    if (isInitialized) {
      ensureOrdersLoaded();
      return;
    }
    isInitialized = true;

    // Restore saved return address before binding listeners
    loadSavedReturnAddress();

    bindEventListeners();
    updatePrintStylesheet(state);

    ensureOrdersLoaded();

    if (state.orderIdsInput) {
      processEnteredOrderIds();
    } else {
      loadDemoOrders();
    }
  }

  function ensureOrdersLoaded() {
    if (typeof window === 'undefined') return;

    // Trigger loadOrders in admin.js if not yet loaded
    if (!window.orderDocuments || window.orderDocuments.length === 0) {
      if (typeof window.loadOrders === 'function') {
        window.loadOrders().then(() => {
          if (state.orderIdsInput) processEnteredOrderIds();
        }).catch(console.warn);
      } else if (window.firebase?.firestore) {
        firebase.firestore().collection('orders').get().then(snap => {
          window.orderDocuments = snap.docs;
          if (state.orderIdsInput) processEnteredOrderIds();
        }).catch(console.warn);
      }
    }
  }

  function bindEventListeners() {
    const byId = id => document.getElementById(id);

    // Order IDs Textarea with input debouncing and enter key
    const textarea = byId('batch-order-ids-input');
    if (textarea) {
      textarea.addEventListener('input', () => {
        state.orderIdsInput = textarea.value;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          processEnteredOrderIds();
        }, 250);
      });

      textarea.addEventListener('blur', () => {
        clearTimeout(debounceTimer);
        processEnteredOrderIds();
      });
    }

    // Clear Button
    byId('batch-clear-ids-btn')?.addEventListener('click', () => {
      state.orderIdsInput = '';
      if (textarea) textarea.value = '';
      activeOrders = [];
      processEnteredOrderIds();
    });

    // Paste Button
    byId('batch-paste-ids-btn')?.addEventListener('click', async () => {
      try {
        if (navigator?.clipboard?.readText) {
          const text = await navigator.clipboard.readText();
          if (textarea) {
            textarea.value = (textarea.value ? textarea.value + '\n' : '') + text;
            state.orderIdsInput = textarea.value;
            processEnteredOrderIds();
          }
        }
      } catch (e) {
        console.warn('Clipboard read failed:', e);
      }
    });

    // Load Demo Orders
    byId('batch-load-demo-btn')?.addEventListener('click', loadDemoOrders);

    // Paper Size Selector
    byId('batch-paper-size-select')?.addEventListener('change', (e) => {
      state.paperSize = e.target.value;
      const customWrap = byId('batch-custom-paper-wrap');
      if (customWrap) {
        customWrap.hidden = state.paperSize !== 'custom';
      }
      updatePackingRecommendation();
      updatePrintStylesheet(state);
      rebuildPreview();
    });

    // Custom Width & Height
    byId('batch-custom-w')?.addEventListener('input', (e) => {
      state.customWidthMm = Math.max(20, parseFloat(e.target.value) || 210);
      updatePrintStylesheet(state);
      rebuildPreview();
    });
    byId('batch-custom-h')?.addEventListener('input', (e) => {
      state.customHeightMm = Math.max(20, parseFloat(e.target.value) || 297);
      updatePrintStylesheet(state);
      rebuildPreview();
    });

    // Orientation Radio Buttons
    document.querySelectorAll('input[name="batch-orientation"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        state.orientation = e.target.value;
        updatePackingRecommendation();
        updatePrintStylesheet(state);
        rebuildPreview();
      });
    });

    // Margins Radio / Select
    byId('batch-margins-select')?.addEventListener('change', (e) => {
      state.margins = e.target.value;
      updatePrintStylesheet(state);
      rebuildPreview();
    });

    // Packing Mode (Auto / Single / Custom)
    document.querySelectorAll('input[name="batch-packing-mode"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        state.packingMode = e.target.value;
        const customPerSheetWrap = byId('batch-custom-per-sheet-wrap');
        if (customPerSheetWrap) {
          customPerSheetWrap.hidden = state.packingMode !== 'custom';
        }
        updatePackingRecommendation();
        rebuildPreview();
      });
    });

    // Custom Per Sheet Select
    byId('batch-custom-per-sheet-select')?.addEventListener('change', (e) => {
      state.customPerSheet = parseInt(e.target.value, 10) || 4;
      updatePackingRecommendation();
      rebuildPreview();
    });

    // Cut Guides Select
    byId('batch-cut-guides-select')?.addEventListener('change', (e) => {
      state.cutGuides = e.target.value;
      rebuildPreview();
    });

    // Template Type Selector
    document.querySelectorAll('input[name="batch-template-type"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        state.templateType = e.target.value;
        updatePackingRecommendation();
        rebuildPreview();
      });
    });

    // Return Address Textarea
    const retAddressEl = byId('batch-return-address-input');
    if (retAddressEl) {
      retAddressEl.value = state.returnAddress;
      retAddressEl.addEventListener('input', () => {
        state.returnAddress = retAddressEl.value;
        // Auto-save return address with debounce
        clearTimeout(addressSaveTimer);
        addressSaveTimer = setTimeout(() => {
          saveReturnAddress(state.returnAddress);
        }, 500);
        rebuildPreview();
      });
      retAddressEl.addEventListener('blur', () => {
        // Save immediately on blur
        clearTimeout(addressSaveTimer);
        saveReturnAddress(state.returnAddress);
      });
    }

    // Checkbox Toggles
    const bindToggle = (id, prop) => {
      const el = byId(id);
      if (el) {
        el.checked = !!state[prop];
        el.addEventListener('change', () => {
          state[prop] = el.checked;
          rebuildPreview();
        });
      }
    };

    bindToggle('batch-toggle-barcode', 'showBarcode');
    bindToggle('batch-toggle-qrcode', 'showQrCode');
    bindToggle('batch-toggle-logo', 'showStoreLogo');
    bindToggle('batch-toggle-return', 'showReturnAddress');
    bindToggle('batch-toggle-contact', 'showCustomerContact');
    bindToggle('batch-toggle-items', 'showItemDetails');
    bindToggle('batch-toggle-prices', 'showPrices');
    bindToggle('batch-toggle-notes', 'showOrderNotes');
    bindToggle('batch-toggle-timestamp', 'showTimestamp');
    bindToggle('batch-toggle-fragile', 'showFragileBadge');
    bindToggle('batch-toggle-ink-saver', 'inkSaver');

    // Zoom Buttons
    document.querySelectorAll('.batch-zoom-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const zoom = btn.dataset.zoom;
        document.querySelectorAll('.batch-zoom-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyZoom(zoom);
      });
    });

    // Print Button
    byId('batch-print-btn')?.addEventListener('click', triggerPrint);

    // Download Standalone HTML Button
    byId('batch-download-html-btn')?.addEventListener('click', downloadStandaloneHTML);

    // Open Clean Print Window Button
    byId('batch-open-print-window-btn')?.addEventListener('click', openCleanPrintWindow);

    // Batch Status Update Button
    byId('batch-status-update-btn')?.addEventListener('click', executeBatchStatusUpdate);

    // Live Orders Picker Modal trigger
    byId('batch-select-live-orders-btn')?.addEventListener('click', openLiveOrdersModal);
    byId('batch-modal-close-btn')?.addEventListener('click', closeLiveOrdersModal);
    byId('batch-modal-apply-btn')?.addEventListener('click', applySelectedLiveOrders);

    // Load Recent Status filters
    byId('batch-load-recent-approved')?.addEventListener('click', () => loadOrdersByStatus('Order Approved'));
    byId('batch-load-recent-printing')?.addEventListener('click', () => loadOrdersByStatus('Printing Product'));
    byId('batch-load-recent-pickup')?.addEventListener('click', () => loadOrdersByStatus('Ready for Pickup'));
  }

  function loadDemoOrders() {
    activeOrders = getSampleOrders();
    const demoIds = activeOrders.map(o => o.order_id).join('\n');
    state.orderIdsInput = demoIds;
    const textarea = document.getElementById('batch-order-ids-input');
    if (textarea) textarea.value = demoIds;
    processEnteredOrderIds();
  }

  async function processEnteredOrderIds() {
    const parsed = parseOrderIds(state.orderIdsInput);
    state.parsedIds = parsed.ids;

    const countPill = document.getElementById('batch-parsed-count-pill');
    if (countPill) {
      countPill.textContent = `${parsed.ids.length} Order ID${parsed.ids.length === 1 ? '' : 's'} (${parsed.duplicatesRemoved} dupes removed)`;
    }

    if (parsed.ids.length === 0) {
      activeOrders = [];
      updateTagsSummary([], []);
      updatePackingRecommendation();
      rebuildPreview();
      return;
    }

    // Show loading state while querying
    const wrap = document.getElementById('batch-tags-summary-wrap');
    if (wrap) {
      wrap.innerHTML = `
        <div class="batch-summary-stats-bar">
          <span class="batch-loading-chip">
            <svg class="batch-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle><path d="M12 2a10 10 0 0 1 10 10"></path></svg>
            Fetching order details for ${parsed.ids.length} order${parsed.ids.length === 1 ? '' : 's'}...
          </span>
        </div>
      `;
    }

    const requestId = ++currentLookupRequestId;

    // Asynchronously resolve all entered order IDs
    const promises = parsed.ids.map(id => lookupOrderById(id));
    const results = await Promise.all(promises);

    // Guard against race conditions if user typed more IDs
    if (requestId !== currentLookupRequestId) return;

    const foundOrders = [];
    const missingIds = [];

    parsed.ids.forEach((rawId, idx) => {
      const resolved = results[idx];
      if (resolved) {
        foundOrders.push(resolved);
      } else {
        missingIds.push(rawId);
        // Fallback placeholder card with prominent warning badge
        foundOrders.push({
          id: rawId,
          order_id: rawId.startsWith('#') ? rawId : `#${rawId}`,
          name: 'Order Not Found',
          email: 'Check order ID for typos',
          phone: '',
          address: 'No records found in Firestore for this order ID.',
          fulfillment_type: 'delivery',
          status: 'Not Found',
          timestamp: new Date(),
          items: [{ name: 'Unknown / Not in database', quantity: 1, price: 0 }],
          item_total: 0,
          total: 0,
          payment_status: 'Unknown',
          isMissing: true
        });
      }
    });

    activeOrders = foundOrders;
    updateTagsSummary(foundOrders, missingIds);
    updatePackingRecommendation();
    rebuildPreview();
  }

  function updateTagsSummary(orders, missingIds) {
    const wrap = document.getElementById('batch-tags-summary-wrap');
    if (!wrap) return;

    if (orders.length === 0) {
      wrap.innerHTML = `<span class="batch-helper-text">No order IDs entered yet. Type or paste order numbers above.</span>`;
      return;
    }

    const validOrders = orders.filter(o => !o.isMissing);
    const totalAmount = validOrders.reduce((sum, o) => sum + (Number(o.total || o.item_total || 0)), 0);
    const totalItems = validOrders.reduce((sum, o) => sum + (Array.isArray(o.items) ? o.items.reduce((s, it) => s + (Number(it.quantity || it.qty) || 1), 0) : 1), 0);

    let html = `
      <div class="batch-summary-stats-bar">
        <span>📦 <strong>${validOrders.length}</strong> of ${orders.length} order${orders.length === 1 ? '' : 's'} found</span>
        <span>•</span>
        <span>🧱 <strong>${totalItems}</strong> items</span>
        <span>•</span>
        <span>💰 Total: <strong>${formatMoney(totalAmount)}</strong></span>
      </div>
    `;

    if (missingIds.length > 0) {
      html += `
        <div class="batch-missing-alert">
          ⚠️ <strong>${missingIds.length} Order ID${missingIds.length === 1 ? '' : 's'} not found in Firestore:</strong>
          <span>${escapeHtml(missingIds.join(', '))}</span>
        </div>
      `;
    }

    wrap.innerHTML = html;
  }

  function updatePackingRecommendation() {
    const infoEl = document.getElementById('batch-packing-info-callout');
    if (!infoEl) return;

    const packing = calculatePacking({
      paperSize: state.paperSize,
      orientation: state.orientation,
      templateType: state.templateType,
      packingMode: state.packingMode,
      customPerSheet: state.customPerSheet,
      totalOrders: activeOrders.length
    });

    const { cols, rows, slipsPerSheet, totalSheets, paperPreset, orientation } = packing;

    infoEl.innerHTML = `
      <div class="batch-info-icon">💡</div>
      <div class="batch-info-text">
        <strong>Capacity: ${slipsPerSheet} slip${slipsPerSheet === 1 ? '' : 's'} per ${paperPreset.shortName}</strong> (${cols} col${cols > 1 ? 's' : ''} × ${rows} row${rows > 1 ? 's' : ''})
        <div class="batch-info-sub">
          ${activeOrders.length} order${activeOrders.length === 1 ? '' : 's'} will pack across <strong>${totalSheets} sheet${totalSheets === 1 ? '' : 's'}</strong> in ${orientation} mode.
        </div>
      </div>
    `;
  }

  function rebuildPreview() {
    const container = document.getElementById('batch-preview-sheets-viewport');
    if (!container) return;

    container.innerHTML = renderAllSheetsHTML(activeOrders, state);

    const totalSheetsPill = document.getElementById('batch-preview-total-sheets-pill');
    if (totalSheetsPill) {
      const total = container.querySelectorAll('.batch-preview-sheet-wrap').length;
      totalSheetsPill.textContent = `${total} Sheet${total === 1 ? '' : 's'} Total`;
    }
  }

  function applyZoom(zoom) {
    state.previewZoom = zoom;
    const viewport = document.getElementById('batch-preview-sheets-viewport');
    if (!viewport) return;

    viewport.classList.remove('zoom-50', 'zoom-75', 'zoom-100', 'zoom-fit');
    if (zoom === 'fit') {
      viewport.classList.add('zoom-fit');
    } else {
      viewport.classList.add(`zoom-${zoom}`);
    }
  }

  // ── 15. EXPORT & ACTIONS ─────────────────────────────────────────
  function triggerPrint() {
    updatePrintStylesheet(state);
    window.print();
  }

  function openCleanPrintWindow() {
    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    if (!printWindow) {
      alert('Popup blocked. Please allow popups to open the clean print window.');
      return;
    }

    const preset = PAPER_PRESETS[state.paperSize] || PAPER_PRESETS.a4;
    const marginPreset = MARGIN_PRESETS[state.margins] || MARGIN_PRESETS.compact;
    const marginMm = marginPreset.valueMm;
    const sheetsHTML = renderAllSheetsHTML(activeOrders, state);
    const orientation = state.orientation === 'auto' ? 'portrait' : state.orientation;

    let widthMm = preset.widthMm;
    let heightMm = preset.heightMm;
    if (state.paperSize === 'custom') {
      widthMm = Math.max(20, parseFloat(state.customWidthMm) || 210);
      heightMm = Math.max(20, parseFloat(state.customHeightMm) || 297);
    }

    if (orientation === 'landscape' && widthMm < heightMm) {
      const temp = widthMm; widthMm = heightMm; heightMm = temp;
    } else if (orientation === 'portrait' && widthMm > heightMm) {
      const temp = widthMm; widthMm = heightMm; heightMm = temp;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Batch Order Print - Creative Souls 3D</title>
        <link rel="stylesheet" href="admin.css">
        <style>
          *, *::before, *::after {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          @page {
            size: ${widthMm}mm ${heightMm}mm;
            margin: 0mm;
          }
          body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .batch-sheet-header-pill { display: none !important; }
          .batch-preview-sheet-wrap {
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            width: 100% !important;
          }
          .batch-preview-sheet-wrap:last-child {
            page-break-after: avoid !important;
            break-after: auto !important;
            margin-bottom: 0 !important;
          }
          .batch-virtual-sheet {
            box-shadow: none !important;
            transform: none !important;
            margin: 0 auto !important;
            width: ${widthMm}mm !important;
            height: ${heightMm}mm !important;
            max-height: ${heightMm}mm !important;
            padding: ${marginMm}mm !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            background: #ffffff !important;
          }
          .batch-sheet-grid {
            width: 100% !important;
            height: 100% !important;
            min-height: 0 !important;
            max-height: 100% !important;
            box-sizing: border-box !important;
          }
        </style>
      </head>
      <body>
        <div id="batch-print-sheets-container">
          ${sheetsHTML}
        </div>
        <script>
          window.addEventListener('load', () => {
            setTimeout(() => {
              window.print();
            }, 300);
          });
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  }

  function downloadStandaloneHTML() {
    const sheetsHTML = renderAllSheetsHTML(activeOrders, state);
    const preset = PAPER_PRESETS[state.paperSize] || PAPER_PRESETS.a4;
    const marginPreset = MARGIN_PRESETS[state.margins] || MARGIN_PRESETS.compact;
    const marginMm = marginPreset.valueMm;
    const orientation = state.orientation === 'auto' ? 'portrait' : state.orientation;

    let widthMm = preset.widthMm;
    let heightMm = preset.heightMm;
    if (state.paperSize === 'custom') {
      widthMm = Math.max(20, parseFloat(state.customWidthMm) || 210);
      heightMm = Math.max(20, parseFloat(state.customHeightMm) || 297);
    }

    if (orientation === 'landscape' && widthMm < heightMm) {
      const temp = widthMm; widthMm = heightMm; heightMm = temp;
    } else if (orientation === 'portrait' && widthMm > heightMm) {
      const temp = widthMm; widthMm = heightMm; heightMm = temp;
    }

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Batch Print Orders - Creative Souls 3D</title>
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 20px; background: #f1f5f9; color: #0f172a; }
    @media print {
      body { background: #ffffff; padding: 0; margin: 0; }
      .no-print { display: none !important; }
      @page { size: ${widthMm}mm ${heightMm}mm; margin: 0mm; }
      .batch-preview-sheet-wrap {
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        page-break-after: always;
        break-after: page;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .batch-preview-sheet-wrap:last-child {
        page-break-after: avoid !important;
        break-after: auto !important;
        margin-bottom: 0 !important;
      }
      .batch-virtual-sheet {
        box-shadow: none !important;
        transform: none !important;
        margin: 0 auto !important;
        width: ${widthMm}mm !important;
        height: ${heightMm}mm !important;
        max-height: ${heightMm}mm !important;
        padding: ${marginMm}mm !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
      }
      .batch-sheet-grid {
        width: 100% !important;
        height: 100% !important;
        min-height: 0 !important;
        max-height: 100% !important;
        box-sizing: border-box !important;
      }
    }
  </style>
  <link rel="stylesheet" href="admin.css">
</head>
<body>
  <div class="no-print" style="margin-bottom:20px;text-align:center;">
    <button onclick="window.print()" style="padding:10px 24px;background:#f59e0b;color:#ffffff;border:none;border-radius:8px;font-size:16px;font-weight:700;cursor:pointer;">🖨️ Print / Save as PDF</button>
  </div>
  ${sheetsHTML}
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Batch_Orders_${Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function executeBatchStatusUpdate() {
    const newStatus = document.getElementById('batch-target-status-select')?.value;
    if (!newStatus) return;

    const validOrders = activeOrders.filter(o => !o.isMissing && o.id);
    if (validOrders.length === 0) {
      alert('No valid existing orders to update.');
      return;
    }

    const confirmMsg = `Are you sure you want to mark all ${validOrders.length} order(s) as "${newStatus}"?`;
    if (!window.confirm(confirmMsg)) return;

    const btn = document.getElementById('batch-status-update-btn');
    if (btn) btn.disabled = true;

    try {
      if (window.firebase?.firestore) {
        const db = firebase.firestore();
        const batch = db.batch();
        let updateCount = 0;

        validOrders.forEach(order => {
          if (order.id) {
            const ref = db.collection('orders').doc(order.id);
            batch.update(ref, {
              status: newStatus,
              status_info: `Updated via Batch Order Print suite on ${new Date().toLocaleString()}`,
              last_updated_at: firebase.firestore.FieldValue.serverTimestamp()
            });
            updateCount++;
          }
        });

        if (updateCount > 0) {
          await batch.commit();
          alert(`Successfully updated ${updateCount} orders to "${newStatus}"!`);
          if (typeof window.loadOrders === 'function') {
            window.loadOrders();
          }
        }
      } else {
        alert(`Demo mode: Marked ${validOrders.length} orders as "${newStatus}".`);
      }
    } catch (e) {
      console.error('Batch status update failed:', e);
      alert('Status update failed: ' + e.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ── 16. LIVE ORDERS MODAL SELECTION ───────────────────────────────
  async function openLiveOrdersModal() {
    const modal = document.getElementById('batch-live-orders-modal');
    if (!modal) return;
    modal.classList.add('active');

    const listWrap = document.getElementById('batch-modal-orders-list');
    if (listWrap) {
      listWrap.innerHTML = `
        <div style="padding:24px;text-align:center;color:#64748b;">
          <svg class="batch-spinner" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle><path d="M12 2a10 10 0 0 1 10 10"></path></svg>
          Loading live orders from Firestore...
        </div>
      `;
    }

    // Ensure orders are loaded from Firestore
    if (!window.orderDocuments || window.orderDocuments.length === 0) {
      if (typeof window.loadOrders === 'function') {
        try { await window.loadOrders(); } catch (e) { console.warn(e); }
      } else if (window.firebase?.firestore) {
        try {
          const snap = await firebase.firestore().collection('orders').get();
          window.orderDocuments = snap.docs;
        } catch (e) { console.warn(e); }
      }
    }

    populateLiveOrdersList();
  }

  function closeLiveOrdersModal() {
    const modal = document.getElementById('batch-live-orders-modal');
    if (modal) modal.classList.remove('active');
  }

  function populateLiveOrdersList() {
    const listWrap = document.getElementById('batch-modal-orders-list');
    if (!listWrap) return;

    const orders = window.orderDocuments || [];
    if (orders.length === 0) {
      listWrap.innerHTML = `
        <div style="padding:24px;text-align:center;color:#64748b;">
          No orders loaded yet. Refresh orders in the admin dashboard or check Firestore connection.
        </div>
      `;
      return;
    }

    const currentEnteredIds = new Set(state.parsedIds.map(id => id.replace(/^#/, '').toLowerCase()));

    listWrap.innerHTML = orders.map(doc => {
      const d = doc.data ? doc.data() : doc;
      const orderId = String(d.order_id || doc.id || '');
      const cleanId = orderId.replace(/^#/, '').toLowerCase();
      const isChecked = currentEnteredIds.has(cleanId);
      const name = d.name || d.customer_name || 'Customer';
      const total = formatMoney(d.total || d.item_total || 0);
      const status = d.status || 'Order Placed';

      return `
        <label class="batch-modal-order-row">
          <input type="checkbox" class="batch-modal-order-cb" value="${escapeHtml(orderId)}" ${isChecked ? 'checked' : ''}/>
          <div class="batch-modal-order-meta">
            <strong>${escapeHtml(orderId)}</strong>
            <span>${escapeHtml(name)} · ${total}</span>
          </div>
          <span class="batch-badge">${escapeHtml(status)}</span>
        </label>
      `;
    }).join('');
  }

  function applySelectedLiveOrders() {
    const checked = document.querySelectorAll('.batch-modal-order-cb:checked');
    const selectedIds = Array.from(checked).map(cb => cb.value);

    state.orderIdsInput = selectedIds.join('\n');
    const textarea = document.getElementById('batch-order-ids-input');
    if (textarea) textarea.value = state.orderIdsInput;

    closeLiveOrdersModal();
    processEnteredOrderIds();
  }

  async function loadOrdersByStatus(statusName) {
    if (!window.orderDocuments || window.orderDocuments.length === 0) {
      if (typeof window.loadOrders === 'function') {
        try { await window.loadOrders(); } catch (e) {}
      } else if (window.firebase?.firestore) {
        try {
          const snap = await firebase.firestore().collection('orders').get();
          window.orderDocuments = snap.docs;
        } catch (e) {}
      }
    }

    const docs = window.orderDocuments || [];
    const matched = docs
      .map(doc => doc.data ? doc.data() : doc)
      .filter(d => String(d.status || '').toLowerCase() === String(statusName).toLowerCase())
      .map(d => d.order_id || d.id);

    if (matched.length === 0) {
      alert(`No orders found with status "${statusName}".`);
      return;
    }

    state.orderIdsInput = matched.join('\n');
    const textarea = document.getElementById('batch-order-ids-input');
    if (textarea) textarea.value = state.orderIdsInput;
    processEnteredOrderIds();
  }

  // ── 17. PUBLIC EXPORTS ───────────────────────────────────────────
  return {
    init,
    state,
    PAPER_PRESETS,
    MARGIN_PRESETS,
    DEFAULT_STATE,
    parseOrderIds,
    normalizeOrderDoc,
    lookupOrderById,
    calculatePacking,
    renderSlipHTML,
    renderAllSheetsHTML,
    generateBarcodeSVG,
    generateQRCodeSVG,
    getSampleOrders,
    processEnteredOrderIds,
    rebuildPreview
  };
});
