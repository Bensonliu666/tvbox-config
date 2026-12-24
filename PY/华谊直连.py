# coding = utf-8
# 华谊 AppDrama 直连源 —— 不依赖 spider.jar / 华谊 APP，直接复现其签名协议
# 协议逆向来源：spider.jar -> com.github.catvod.spider.AppDrama
#
# 多域名容错：
#   1. CDN 配置地址（SITES）可多个，任一可取到 domain 即生效
#   2. domain 用不上时回退到内置 seed 域名池
#   3. 单个域名失败自动拉黑冷却并切换到下一个，全流程无感
#   4. 成功域名写入缓存，下次启动优先复用
#   5. ext 可覆盖：{"site":"...","domain":"...","publicKey":"..."}
import sys
import re
import json
import time
import base64
import random
import uuid
import requests
from Crypto.Cipher import AES
from Crypto.Cipher import PKCS1_v1_5
from Crypto.PublicKey import RSA
from Crypto.Util.Padding import pad

sys.path.append('..')
from base.spider import Spider

# CDN 配置下发地址（换域名时只改这里，或通过 ext.site 传入）
SITES = [
    "https://1851089669.cdn.123clouddisk.com/1851089669/44107727",
]

# 兜底 API 域名池：CDN 配置取不到时依次尝试
HOST_SEED = [
    "http://43.241.18.119:18004",
]

# 首次握手公钥（zone 会下发新公钥替换）
PUB_INIT = "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCr8SzZhjYy+rsya1K09t8d2K50pWFoBkgUqMpKOiW+3IEVKd4eTdvg9RSOjQ82kypL6R9BnsmrS1V8s4PVDwjQbUtYhTPPC9Hz16qY7rpD6m0d2vr09/UpWQ5uOy9PR0QTrsioveZ+DIe9jc3C+zBCu/kZSY/R8stwJoiitki3gwIDAQAB"
AES_KEY = "ed5fdsgucxumegqa"
APP_PKG = "com.lxf.sncgtzxyx"
APP_NAME = "华谊"
APP_VER = "6.0.0.1"
DATA_KEY = "V04XQZNYRWN6T0JODZFIAG5CTZB3PT0="
DATA_IV = "OC1A06E197EF10CF3F6058CA7A803B5E"
CHARS = "1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
UA = "okhttp/3.12.1"

BAD_COOLDOWN = 600      # 失败域名冷却秒数
ZONE_TTL = 7200         # 公钥缓存时长
HTTP_TIMEOUT = 20


def frand(n):
    return ''.join(random.choice(CHARS) for _ in range(n - 1)) + '='


URL_RE = re.compile(r'https?://[^\s"\'<>\\]{6,}')
VIDEO_RE = re.compile(r'(?i)\.(mp4|m3u8|flv|mkv|avi|ts|mov|mpd|m4a|wmv)(\?.*)?$')


def pick_url(v):
    """图片字段在协议里是嵌套 message（内部 f=1 或 f=2），需从字节流里抽出首个 URL"""
    if not v:
        return ''
    if isinstance(v, bytes):
        v = v.decode('utf-8', 'ignore')
    for mm in URL_RE.finditer(v):
        u = mm.group(0)
        # 服务端偶发只下发图床域名没有路径，这种空地址会让列表变成破图
        if not re.match(r'^https?://[^/]+/?$', u):
            return u
    return ''


def decode_id(s):
    """播放 id 用无填充 urlsafe base64 传递，避免 TVBox 把 +/= 当分隔符吃掉"""
    s = str(s or '').strip()
    if not s:
        return None
    pad = '=' * (-len(s) % 4)
    for fn in (base64.urlsafe_b64decode, base64.b64decode):
        try:
            return json.loads(fn(s + pad).decode('utf-8'))
        except Exception:
            continue
    return None




def aes_cbc_hex(text, key=AES_KEY, iv=AES_KEY):
    c = AES.new(key.encode(), AES.MODE_CBC, iv.encode())
    return c.encrypt(pad(text.encode(), 16)).hex()


def aes_ecb_b64(text, key):
    c = AES.new(key.encode(), AES.MODE_ECB)
    return base64.b64encode(c.encrypt(pad(text.encode(), 16))).decode()


def rsa_b64(text, pub):
    key = RSA.import_key(base64.b64decode(pub))
    return base64.b64encode(PKCS1_v1_5.new(key).encrypt(text.encode())).decode()


def vint(n):
    o = b''
    while True:
        b = n & 0x7f
        n >>= 7
        if n:
            o += bytes([b | 0x80])
        else:
            o += bytes([b])
            break
    return o


def pb_str(f, v):
    b = v.encode()
    return vint(f << 3 | 2) + vint(len(b)) + b


def pb_int(f, v):
    return vint(f << 3) + vint(v)


def pb_read(b, p):
    r = 0
    s = 0
    while True:
        x = b[p]
        p += 1
        r |= (x & 0x7f) << s
        if not x & 0x80:
            break
        s += 7
    return r, p


def pb_parse(b):
    p = 0
    out = []
    while p < len(b):
        t, p = pb_read(b, p)
        f, w = t >> 3, t & 7
        if w == 0:
            v, p = pb_read(b, p)
        elif w == 2:
            l, p = pb_read(b, p)
            v = b[p:p + l]
            p += l
        elif w == 5:
            v = b[p:p + 4]
            p += 4
        elif w == 1:
            v = b[p:p + 8]
            p += 8
        else:
            break
        out.append((f, w, v))
    return out


def pb_dict(b):
    d = {}
    for f, w, v in pb_parse(b):
        d[f] = v.decode('utf-8', 'replace') if w == 2 else v
    return d


def pb_group(b, field):
    return [v for f, w, v in pb_parse(b) if f == field and w == 2]


class Spider(Spider):

    def getName(self):
        return "华谊直连"

    def init(self, extend=''):
        ext = {}
        if isinstance(extend, str) and extend.strip():
            try:
                ext = json.loads(extend)
            except Exception:
                ext = {}
        elif isinstance(extend, dict):
            ext = extend
        self.ext = ext

        # ext 指定的地址排在最前，但内置候选仍然保留，避免 ext 写错就彻底连不上
        self.sites = ([ext['site']] if ext.get('site') else []) + \
                     [x for x in SITES if x != ext.get('site')]
        self.seed_hosts = ([ext['domain']] if ext.get('domain') else []) + \
                          [x for x in HOST_SEED if x != ext.get('domain')]
        self.pub = ext.get('publicKey') or PUB_INIT
        self.host = ext.get('domain') or ''
        self.bad = {}
        self.zone_ts = 0
        self.session = requests.Session()

    # ---------- 域名发现与健康度 ----------
    def _cache_get(self, k):
        try:
            return self.getCache(k)
        except Exception:
            return None

    def _cache_set(self, k, v):
        try:
            self.setCache(k, v)
        except Exception:
            pass

    def _is_bad(self, h):
        t = self.bad.get(h)
        if not t:
            return False
        if time.time() < t:
            return True
        self.bad.pop(h, None)
        return False

    def _mark_bad(self, h):
        self.bad[h] = time.time() + BAD_COOLDOWN
        if self.host == h:
            self.host = ''

    def _set_host(self, h):
        if h and h != self.host:
            self.host = h
            self.zone_ts = 0
            self._cache_set('hy_host', h)

    def _discover(self, force=False):
        """返回一个可用 host；按 ext > 缓存 > CDN 配置 > 种子池 的顺序取。"""
        if not force and self.host and not self._is_bad(self.host):
            return self.host

        if not force:
            c = self._cache_get('hy_host')
            if c and isinstance(c, str) and not self._is_bad(c):
                self.host = c
                return c

        for s in self.sites:
            try:
                j = requests.get(s, timeout=8).json()
            except Exception:
                continue
            if not isinstance(j, dict):
                continue
            cand = []
            if j.get('domain'):
                cand.append(j['domain'])
            for k in ('domains', 'backup', 'backups'):
                v = j.get(k)
                if isinstance(v, list):
                    cand.extend([x for x in v if isinstance(x, str)])
            for x in cand:
                x = x.strip()
                if not x:
                    continue
                if not x.startswith('http'):
                    x = 'http://' + x
                if not self._is_bad(x):
                    self._set_host(x)
                    return x

        for h in self.seed_hosts:
            if h and not self._is_bad(h):
                self._set_host(h)
                return h

        # 全挂了：清空冷却再来一轮，避免彻底锁死
        self.bad.clear()
        for h in self.seed_hosts:
            if h:
                self._set_host(h)
                return h
        return self.host

    # ---------- 协议层 ----------
    def _device(self):
        u = uuid.uuid4().hex.upper()
        return {
            "country": "CN", "vName": APP_VER, "cpuId": "MT6893Z%2FCZA", "young": 0,
            "facturer": "Xiaomi", "pkg": APP_PKG, "uuid": u, "resolution": "1080x2272",
            "mac": "02%3A00%3A00%3A00%3A00%3A00", "abid": "397", "model": "M2012K11AC",
            "plat": "android", "udid": u, "dpi": "440", "net": "1", "lang": "zh",
            "brand": "Redmi", "density": "2.75", "appName": APP_NAME, "cpu": "arm64-v8a",
            "chid": "10000", "carrier": "%E8%81%94%E9%80%9A", "_vOsCode": 30, "vOs": "11",
            "v": 1, "tenantId": "", "vApp": APP_VER.replace('.', ''), "device": 0,
            "androidID": u[:16].lower()
        }

    def _headers(self):
        p = self._device()
        ts = int(time.time() * 1000)
        r = frand(16)
        p["sig"] = rsa_b64(str(ts) + r + p["vApp"], self.pub)
        p["random_str"] = r
        p["timestamp"] = ts
        e = aes_ecb_b64(str(ts) + r, DATA_IV)
        p["sig2"] = e[:8]
        p["sig3"] = e[8:]
        pd = aes_cbc_hex(json.dumps(p, separators=(',', ':'), ensure_ascii=False))
        return {
            "User-Agent": UA,
            "Accept": "application/x-protobuf",
            "Content-Type": "application/x-protobuf",
            "publicParams": json.dumps({"paramsData": pd}, separators=(',', ':'))
        }

    def _post(self, path, data):
        """带域名轮换的 POST：失败换下一个 host 重试。"""
        err = None
        for i in range(max(2, len(self.seed_hosts) + len(self.sites))):
            h = self._discover(force=(i > 0))
            if not h:
                break
            try:
                r = self.session.post(h + path, data=data, headers=self._headers(),
                                      timeout=HTTP_TIMEOUT)
                if r.status_code == 200 and r.content:
                    return r.content
                self._mark_bad(h)
                err = 'http%s' % r.status_code
            except Exception as e:
                self._mark_bad(h)
                err = type(e).__name__
        raise IOError('all hosts failed: %s' % err)

    def _get_json(self, path):
        err = None
        for i in range(2):
            h = self._discover(force=(i > 0))
            if not h:
                break
            hd = self._headers()
            hd["Accept"] = "application/json"
            hd["Content-Type"] = "application/json; charset=utf-8"
            try:
                r = self.session.get(h + path, headers=hd, timeout=HTTP_TIMEOUT)
                if r.status_code == 200 and r.content:
                    return r.json()
                self._mark_bad(h)
                err = 'http%s' % r.status_code
            except Exception as e:
                self._mark_bad(h)
                err = type(e).__name__
        raise IOError('all hosts failed: %s' % err)

    def _zone(self, force=False):
        if not force and self.zone_ts and time.time() - self.zone_ts < ZONE_TTL:
            return
        for attempt in range(2):
            ts = int(time.time() * 1000)
            r = frand(16)
            body = (pb_int(1, ts) + pb_str(2, rsa_b64(str(ts) + r, self.pub)) +
                    pb_str(4, r) + pb_str(3, frand(16)) + pb_str(5, frand(16)))
            try:
                raw = self._post("/api/v5/find/app/zone", body)
            except Exception:
                self.pub = PUB_INIT
                continue
            sub = pb_group(raw, 3)
            if sub:
                d = pb_dict(sub[0])
                key = ''.join([str(d.get(i, '')) for i in (2, 3, 4, 5)])
                if key:
                    self.pub = key
                self.zone_ts = time.time()
                return
            # 公钥可能随域名/部署变更：换回初始公钥再试一次
            if pb_dict(raw).get(1) == 100003 and attempt == 0:
                self.pub = PUB_INIT
                continue
            break
        self.zone_ts = time.time()

    def _secure(self, params):
        ts = int(time.time() * 1000)
        r8 = frand(8)
        fakestr = frand(20)
        q = "&".join("%s=%s" % (k, v) for k, v in params.items() if v not in (None, ''))
        s2 = r8 + aes_ecb_b64(q + str(ts), DATA_KEY)
        return (pb_str(1, s2[:20]) + pb_str(2, s2[20:]) + pb_str(3, fakestr) +
                pb_int(4, ts) + pb_str(5, r8))

    def _call(self, path, params, expect_data=True):
        """业务请求：数据为空时视为域名异常，强制重新发现后重试一次。"""
        raw = b''
        for attempt in range(2):
            self._zone(force=(attempt > 0))
            raw = self._post(path, self._secure(params))
            if not expect_data or pb_group(raw, 3):
                return raw
            self._discover(force=True)
        return raw

    # ---------- 站点接口 ----------
    def homeContent(self, filter):
        classes = []
        filters = {}
        try:
            j = self._get_json("/api/v3/drama/getCategory?orderBy=type_id")
            for c in j.get("data") or []:
                tid = str(c.get("id"))
                classes.append({"type_id": tid, "type_name": c.get("name")})
                try:
                    cv = json.loads(c.get("converUrl") or "{}")
                except Exception:
                    cv = {}
                fl = []
                for label, key in (("剧情", "class"), ("地区", "area"),
                                   ("语言", "lang"), ("年份", "year")):
                    vals = [x for x in (cv.get(key) or "").split(",") if x]
                    if vals:
                        fl.append({"key": key, "name": label,
                                   "value": [{"n": v, "v": v} for v in vals]})
                if fl:
                    fl.append({"key": "extend_sort", "name": "排序", "value": [
                        {"n": "最新", "v": "最新"}, {"n": "最热", "v": "最热"},
                        {"n": "好评", "v": "好评"}]})
                    filters[tid] = fl
        except Exception:
            classes = [{"type_id": "21", "type_name": "电影"}, {"type_id": "22", "type_name": "剧集"},
                       {"type_id": "25", "type_name": "动漫"}, {"type_id": "26", "type_name": "综艺"},
                       {"type_id": "27", "type_name": "短剧"}, {"type_id": "30", "type_name": "纪录片"}]
        return {"class": classes, "filters": filters}

    def homeVideoContent(self):
        return {"list": []}

    def _vod(self, d):
        return {
            "vod_id": str(d.get(3, '')),
            "vod_name": d.get(5, ''),
            "vod_pic": pick_url(d.get(2, '')),
            "vod_remarks": d.get(13, ''),
            "vod_year": str(d.get(14, '')),
            "vod_area": d.get(1, ''),
            "vod_actor": d.get(12, ''),
            "vod_director": d.get(7, ''),
            "vod_content": d.get(4, ''),
        }

    def categoryContent(self, tid, pg, filter, extend):
        extend = extend or {}
        params = {
            "pagesize": "21", "typeId1": str(tid), "page": str(pg),
            "vodOrderBy": extend.get("extend_sort") or "最新",
            "vodArea": extend.get("area") or "",
            "vodLang": extend.get("lang") or "",
            "vodClass": extend.get("class") or "",
            "vodYear": extend.get("year") or "",
        }
        raw = self._call("/api/proto/v5/drama/category", params)
        data = pb_group(raw, 3)
        vlist = []
        if data:
            for b in pb_group(data[0], 1):
                vlist.append(self._vod(pb_dict(b)))
        return {"list": vlist, "page": int(pg), "pagecount": 9999,
                "limit": 21, "total": len(vlist)}

    def detailContent(self, ids):
        vid = ids[0] if isinstance(ids, (list, tuple)) else ids
        raw = self._call("/api/proto/v5/drama/getDetail", {"id": str(vid)})
        data = pb_group(raw, 3)
        if not data:
            return {"list": []}
        d = pb_dict(data[0])
        vod = {
            "vod_id": str(vid), "vod_name": d.get(9, ''), "vod_pic": pick_url(d.get(2, '')),
            "vod_area": d.get(1, ''), "vod_year": str(d.get(18, '')),
            "vod_actor": d.get(25, ''), "vod_director": d.get(12, ''),
            "vod_remarks": d.get(26, ''), "vod_content": d.get(6, ''),
        }
        froms = []
        urls = []
        groups = {}
        for vb in pb_group(data[0], 29):
            v = pb_dict(vb)
            cn = v.get(10) or "橘汁"
            src = v.get(9) or ""
            path = v.get(4) or ""
            title = v.get(2) or "正片"
            if not path:
                continue
            if cn not in groups:
                groups[cn] = []
                froms.append(cn)
            payload = base64.urlsafe_b64encode(json.dumps(
                {"vodPlayFrom": src, "playUrl": path},
                separators=(',', ':')).encode()).decode().rstrip('=')
            groups[cn].append("%s$%s" % (title, payload))
        for cn in froms:
            urls.append("#".join(groups[cn]))
        vod["vod_play_from"] = "$$$".join(froms)
        vod["vod_play_url"] = "$$$".join(urls)
        return {"list": [vod]}

    def searchContent(self, key, quick, pg="1"):
        params = {"searchKeys": key, "page": str(pg), "pagesize": "21"}
        raw = self._call("/api/proto/v5/drama/search", params, expect_data=False)
        data = pb_group(raw, 3)
        vlist = []
        if data:
            for b in pb_group(data[0], 1):
                vlist.append(self._vod(pb_dict(b)))
        return {"list": vlist}

    def playerContent(self, flag, id, vipFlags):
        obj = decode_id(id)
        if not obj:
            obj = {"vodPlayFrom": flag, "playUrl": id}
        url = ""
        hd = {}
        try:
            raw = self._call("/api/proto/v5/videoUsableUrl", {
                "vodPlayFrom": obj.get("vodPlayFrom", ""),
                "playUrl": obj.get("playUrl", ""),
            })
            sub = pb_group(raw, 3)
            if sub:
                for f, w, v in pb_parse(sub[0]):
                    if w != 2:
                        continue
                    if f == 1:
                        url = v.decode('utf-8', 'ignore')
                        continue
                    # ParsePlayUrlBean.headers 是 map<string,string>，按嵌套 message 解
                    kv = {}
                    for ff, ww, vv in pb_parse(v):
                        if ww == 2 and ff in (1, 2):
                            kv[ff] = vv.decode('utf-8', 'ignore')
                    if 1 in kv and 2 in kv and re.match(r'^[A-Za-z0-9-]{1,40}$', kv[1]):
                        hd[kv[1]] = kv[2]
        except Exception:
            url = ""

        if not url:
            return {"parse": 0, "playUrl": "", "url": "", "header": ""}

        # 腾讯/爱奇艺镜像只开 http，https 会直接 503
        if url.startswith('https://43.248.128.'):
            url = 'http://' + url[8:]

        # 只有平台网页地址才交给解析器；快手/西瓜/腾讯镜像等直链一律直连
        try:
            host = url.split('/')[2].split(':')[0].lower()
        except Exception:
            host = ''
        pages = ('youku.com', 'iqiyi.com', 'qq.com', 'mgtv.com', 'bilibili.com', 'sohu.com')
        is_page = any(host == p or host.endswith('.' + p) for p in pages)
        if is_page and not VIDEO_RE.search(url):
            return {"parse": 1, "playUrl": url, "url": url, "header": hd}

        # 部分 CDN 会按 UA 拒绝请求，接口没下发请求头时补上 App 自己的 UA
        if not hd:
            hd = {"User-Agent": UA}
        return {"parse": 0, "playUrl": url, "url": url, "header": hd}

    def isVideoFormat(self, url):
        return False

    def manualVideoCheck(self):
        return False

    def localProxy(self, params):
        return None
