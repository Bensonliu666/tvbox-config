var rule = {
    title: '网飞猫',
    host: 'https://www.ncat25.com',
    homeUrl: '/',
    url: '/channel/fyclass.html',
    searchUrl: '/search?k=**&t=',
    searchable: 2,
    quickSearch: 1,
    filterable: 0,
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9'
    },
    timeout: 9000,
    class_name: '电影&连续剧&动漫&综艺纪录&短剧',
    class_url: '1&2&3&4&6',
    play_parse: true,
    limit: 6,
    推荐: '*',
    一级: $js.toString(() => {
        var ck = ncatCtx();
        var isHome = (typeof TYPE !== 'undefined' && TYPE === 'home');
        var cate = (typeof MY_CATE !== 'undefined') ? MY_CATE : '1';
        var url = isHome ? (ck.host + '/') : (ck.host + '/channel/' + cate + '.html');
        var html = ncatGet(url, ck);
        VODS = ncatList(html, ck.host);
    }),
    二级: $js.toString(() => {
        var ck = ncatCtx();
        var url = (typeof input === 'string' && input.indexOf('http') === 0) ? input : (ck.host + '/detail/' + input + '.html');
        var html = ncatGet(url, ck);
        VOD = ncatDetail(html, url, ck);
    }),
    搜索: $js.toString(() => {
        var ck = ncatCtx();
        var kw = (typeof KEY !== 'undefined') ? KEY : '';
        var token = ncatToken(ck);
        var url = ck.host + '/search?k=' + encodeURIComponent(kw) + '&t=' + encodeURIComponent(token);
        var html = ncatGet(url, ck);
        VODS = ncatList(html, ck.host);
    }),
    lazy: $js.toString(() => {
        var ck = ncatCtx();
        var page = input;
        var html = ncatGet(page, ck, {'Referer': page});
        var m = /playSource\s*=\s*\{\s*src:\s*"([^"]+)"/.exec(html || '');
        if (m && m[1] && m[1].indexOf('http') === 0) {
            input = {parse: 0, jx: 0, url: m[1], header: {'User-Agent': NCAT_UA, 'Referer': ck.host + '/'}};
        } else {
            input = {parse: 1, jx: 1, url: page, header: {'User-Agent': NCAT_UA, 'Referer': ck.host + '/'}};
        }
    })
};

/* ------------------------------------------------------------------ *
 * 网飞猫（ncat25.com / ncat1.app）
 * 反爬：cdndefend，SHA1 工作量证明，每域名 hash 不同
 * ------------------------------------------------------------------ */
var NCAT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36';
var _NCAT_HOSTS = ['https://www.ncat25.com', 'https://www.ncat1.app'];
var _ncatCtx = null;
var _ncatRes = '';
var _ncatToken = '';

/* ---- SHA1 工作量证明求解 ---- *
 * 条件：sha1(h + i) 的第 n1 字节 == 0xB0 且第 n1+1 字节 == 0x0B
 * 输入总长固定 < 56 字节，只走单块压缩，已按 4 段展开优化 */
var _ncatB = new Uint8Array(64);
var _ncatW = new Int32Array(80);
function ncatSolve(h) {
    var n1 = parseInt(h.charAt(0), 16);
    var B = _ncatB, W = _ncatW, k;
    for (k = 0; k < h.length; k++) B[k] = h.charCodeAt(k) & 0xff;
    for (var t = 0; t < 20000000; t++) {
        var s = '' + t, sl = s.length, n = 40 + sl;
        for (k = 0; k < sl; k++) B[40 + k] = s.charCodeAt(k) & 0xff;
        B[n] = 0x80;
        for (k = n + 1; k < 56; k++) B[k] = 0;
        var bits = n * 8;
        B[56] = 0; B[57] = 0; B[58] = 0; B[59] = 0; B[60] = 0; B[61] = 0;
        B[62] = (bits >>> 8) & 0xff; B[63] = bits & 0xff;

        for (k = 0; k < 16; k++) W[k] = (B[k * 4] << 24) | (B[k * 4 + 1] << 16) | (B[k * 4 + 2] << 8) | B[k * 4 + 3];
        for (k = 16; k < 80; k++) { var x = W[k - 3] ^ W[k - 8] ^ W[k - 14] ^ W[k - 16]; W[k] = (x << 1) | (x >>> 31); }

        var a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476, e = 0xC3D2E1F0, y;
        for (k = 0; k < 20; k++) { y = ((b & c) | (~b & d)) + e + 0x5A827999 + W[k] + ((a << 5) | (a >>> 27)) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = y; }
        for (k = 20; k < 40; k++) { y = (b ^ c ^ d) + e + 0x6ED9EBA1 + W[k] + ((a << 5) | (a >>> 27)) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = y; }
        for (k = 40; k < 60; k++) { y = ((b & c) | (b & d) | (c & d)) + e + 0x8F1BBCDC + W[k] + ((a << 5) | (a >>> 27)) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = y; }
        for (k = 60; k < 80; k++) { y = (b ^ c ^ d) + e + 0xCA62C1D6 + W[k] + ((a << 5) | (a >>> 27)) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = y; }

        var H1 = (0x67452301 + a) | 0, H2 = (0xEFCDAB89 + b) | 0, H3 = (0x98BADCFE + c) | 0,
            H4 = (0x10325476 + d) | 0, H5 = (0xC3D2E1F0 + e) | 0;
        var dg = [H1 >>> 24 & 0xff, (H1 >>> 16) & 0xff, (H1 >>> 8) & 0xff, H1 & 0xff,
            H2 >>> 24 & 0xff, (H2 >>> 16) & 0xff, (H2 >>> 8) & 0xff, H2 & 0xff,
            H3 >>> 24 & 0xff, (H3 >>> 16) & 0xff, (H3 >>> 8) & 0xff, H3 & 0xff,
            H4 >>> 24 & 0xff, (H4 >>> 16) & 0xff, (H4 >>> 8) & 0xff, H4 & 0xff,
            H5 >>> 24 & 0xff, (H5 >>> 16) & 0xff, (H5 >>> 8) & 0xff, H5 & 0xff];
        if (dg[n1] === 0xb0 && dg[n1 + 1] === 0x0b) return h + s;
    }
    return '';
}

/* ---- 请求封装 ---- */
function ncatGet(url, ck, extra) {
    var h = {'User-Agent': NCAT_UA, 'Accept-Language': 'zh-CN,zh;q=0.9'};
    if (ck && ck.ck && ck.ck !== '-') h['Cookie'] = ck.ck;
    h['Referer'] = (ck && ck.host ? ck.host : _NCAT_HOSTS[0]) + '/';
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    try { return request(url, {headers: h}) || ''; } catch (e) { return ''; }
}

/* ---- 尝试解某个域名的挑战，成功返回 {host, ck}，失败返回 null ---- */
function ncatCrack(host) {
    var hd = {'User-Agent': NCAT_UA, 'Referer': host + '/'};
    var html = '';
    try { html = request(host + '/', {headers: hd, redirect: false}) || ''; } catch (e) { return null; }
    if (!html) return null;
    var m = /a0_0x2a54=\['([0-9A-F]{40})'/.exec(html);
    if (!m) return {host: host, ck: '-'};          // 没有挑战页，直接可用
    var sol = ncatSolve(m[1]);
    if (!sol) return null;
    var cookie = 'cdndefend_js_cookie=' + sol;
    try {
        var html2 = request(host + '/', {headers: {'User-Agent': NCAT_UA, 'Referer': host + '/', 'Cookie': cookie}}) || '';
        if (html2 && html2.indexOf('a0_0x2a54') < 0) return {host: host, ck: cookie};
    } catch (e) { }
    return {host: host, ck: cookie};
}

/* ---- 选域名（带缓存），多个域名依次尝试 ---- */
function ncatCtx() {
    if (_ncatCtx) return _ncatCtx;
    for (var i = 0; i < _NCAT_HOSTS.length; i++) {
        var r = ncatCrack(_NCAT_HOSTS[i]);
        if (r) { _ncatCtx = r; return r; }
    }
    _ncatCtx = {host: _NCAT_HOSTS[0], ck: '-'};
    return _ncatCtx;
}

/* ---- 搜索 token（首页表单里）---- */
function ncatToken(ck) {
    if (_ncatToken) return _ncatToken;
    var html = ncatGet(ck.host + '/', ck);
    var m = /name="t"\s+value="([^"]+)"/.exec(html);
    if (m) _ncatToken = m[1];
    return _ncatToken;
}

/* ---- 封面资源域 ----
 * 原生 py 会先拉 vf.esadj.com 的 rdul.js 再测速选域，这里改成静态，
 * 避免封面域失联时拖慢整个列表。封面挂了不影响播放。
 * 若封面全白，把第一个换成 vres.enbymae.com 或 vres.zyxpedu.com */
var _NCAT_RES = ['https://vres.cyscyy.com', 'https://vres.enbymae.com', 'https://vres.zyxpedu.com'];
function ncatRes() {
    if (!_ncatRes) _ncatRes = _NCAT_RES[0];
    return _ncatRes;
}

function ncatPic(src) {
    if (!src) return '';
    if (src.indexOf('http') === 0) return src;
    return ncatRes() + src;
}

/* ---- 列表解析：首页 / 分类 / 搜索 ---- */
function ncatList(html, host) {
    var out = [], seen = {}, i;
    if (!html) return out;
    var segs = html.split('<div class="module-item">');
    for (i = 1; i < segs.length; i++) {
        var seg = segs[i];
        var mh = /href="\/detail\/(\d+)\.html"/.exec(seg);
        if (!mh) continue;
        var vid = mh[1];
        if (seen[vid]) continue;
        var mn = /<div class="v-item-title">([\s\S]*?)<\/div>/.exec(seg);
        var name = mn ? mn[1].replace(/<[^>]+>/g, '').trim() : '';
        if (!name) continue;
        seen[vid] = 1;
        var mr = /<div class="v-item-bottom">\s*<span>([\s\S]*?)<\/span>/.exec(seg);
        var remark = mr ? mr[1].replace(/<[^>]+>/g, '').trim() : '';
        var pic = '', re = /data-original="([^"]+)"/g, pm;
        while ((pm = re.exec(seg))) {
            var p = pm[1];
            if (p.indexOf('logo_placeholder') < 0 && p.indexOf('vod_pc_static_ncat') < 0) { pic = p; break; }
        }
        out.push({vod_id: host + '/detail/' + vid + '.html', vod_name: name, vod_pic: ncatPic(pic), vod_remarks: remark});
    }
    if (!out.length) {
        var re2 = /<a href="\/detail\/(\d+)\.html"\s+class="search-result-item">([\s\S]*?)<\/a>/g, m2;
        while ((m2 = re2.exec(html))) {
            var id = m2[1];
            if (seen[id]) continue;
            seen[id] = 1;
            var s = m2[2];
            var alt = /<img[^>]+alt="([^"]*)"/.exec(s);
            var dp = /<img[^>]+data-original="([^"]+)"/.exec(s);
            out.push({vod_id: host + '/detail/' + id + '.html', vod_name: alt ? alt[1] : '', vod_pic: ncatPic(dp ? dp[1] : ''), vod_remarks: ''});
        }
    }
    return out;
}

/* ---- 详情解析 ---- */
function ncatDetail(html, url, ck) {
    var vod = {vod_id: url, vod_name: '', vod_pic: '', vod_remarks: '', vod_year: '', vod_director: '', vod_actor: '', vod_content: ''};
    if (!html) return vod;

    // 标题（排除用水印数学字母伪装域名的 strong）
    var dm = /class="detail-title[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(html);
    if (dm) {
        var re = /<strong[^>]*>([^<]{2,60})<\/strong>/g, t;
        while ((t = re.exec(dm[1]))) {
            var s = t[1].trim(), bad = false;
            for (var i = 0; i < s.length; i++) {
                // 数学字母是补充平面字符，charCodeAt 只会取到代理对，必须用 codePointAt
                var cc = s.codePointAt ? s.codePointAt(i) : s.charCodeAt(i);
                if (cc >= 0x1D400 && cc <= 0x1D7FF) { bad = true; break; }
            }
            if (!bad && !/[a-zA-Z0-9]{2,}\./.test(s)) { vod.vod_name = s; break; }
        }
    }

    // 封面
    var pcm = /data-original="(\/vod1\/vod\/cover\/[^"]+)"/.exec(html);
    if (pcm) vod.vod_pic = ncatPic(pcm[1]);

    // 信息行
    var info = {};
    var ri = /class="detail-info-row-side">([^<]*)<\/div>\s*<div class="detail-info-row-main">([\s\S]*?)<\/div>/g, mi;
    while ((mi = ri.exec(html))) {
        var side = mi[1].replace(/[：:]\s*$/, '').trim();
        var main = mi[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (side === '导演' || side === '演员' || side === '首映' || side === '备注') info[side] = main;
    }
    vod.vod_remarks = info['备注'] || '';
    vod.vod_year = (info['首映'] || '').substring(0, 4);
    vod.vod_director = info['导演'] || '';
    vod.vod_actor = info['演员'] || '';

    // 播放线路：按 episode-list 分块（避开 episode-list-box-main 前缀，避免嵌套 div 截断）
    var sources = [], rs = /<span class="source-item-label">([^<]*)<\/span>/g, ms;
    while ((ms = rs.exec(html))) {
        var sn = ms[1].replace(/<[^>]+>/g, '').trim();
        if (sn) sources.push(sn);
    }

    var from = [], urls = [];
    var zone = html;
    var bi = html.indexOf('episode-list-box-main');
    if (bi >= 0) zone = html.substring(bi);
    var blocks = zone.split(/<div class="episode-list(?!-)[^"]*"/);
    for (var j = 1; j < blocks.length; j++) {
        var eps = [], re2 = /href="(\/play\/[^"]+)"[^>]*class="episode-item"[^>]*>\s*<span>([^<]*)<\/span>/g, me;
        while ((me = re2.exec(blocks[j]))) eps.push(me[2].trim() + '$' + ck.host + me[1]);
        if (!eps.length) continue;
        from.push(sources[from.length] || ('线路' + (from.length + 1)));
        urls.push(eps.join('#'));
    }
    if (urls.length) {
        vod.vod_play_from = from.join('$$$');
        vod.vod_play_url = urls.join('$$$');
    }
    return vod;
}
//（注：内容由AI生成）