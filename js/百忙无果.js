//小心儿悠悠//
var rule = {
    title: '百忙无果[官]',
    host: 'https://pianku.api.mgtv.com',
    homeUrl: 'https://pianku.api.mgtv.com/rider/list/pcweb/v3?platform=pcweb&channelId=2&pn=1&pc=80&hudong=1&_support=10000000&kind=a1&area=a1',
    推荐: '*',
    searchUrl: 'https://mobileso.bz.mgtv.com/pc/search/v2?q=**&pn=fypage&pc=10',
    detailUrl: 'https://pcweb.api.mgtv.com/episode/list?page=1&size=50&video_id=fyid',
    searchable: 2,
    quickSearch: 0,
    filterable: 1,
    multi: 1,
    url: '/rider/list/pcweb/v3?platform=pcweb&channelId=fyclass&pn=fypage&pc=80&hudong=1&_support=10000000&kind=a1&area=a1',
    filter_url: 'year={{fl.year or "all"}}&sort={{fl.sort or "all"}}&chargeInfo={{fl.chargeInfo or "all"}}',
    headers: {
        'User-Agent': 'PC_UA'
    },
    timeout: 5000,
    class_name: '电视剧&电影&综艺&动漫&纪录片&教育&少儿',
    class_url: '2&3&1&50&51&115&10',
    filter: {
        "1": getCommonFilter(),
        "2": getCommonFilter(),
        "3": getCommonFilter(),
        "50": getCommonFilter(),
        "51": getCommonFilter(),
        "115": getCommonFilter()
    },
    limit: 20,
    play_parse: true,
    lazy: $js.toString(() => {
        try {
            let api = input.split("?")[0];
            let response = fetch(api, {
                method: 'get',
                headers: {
                    'User-Agent': 'okhttp/3.14.9',
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });
            let bata = JSON.parse(response);
            input = {
                parse: 0,
                url: bata.url.includes("mgtv") ? bata.url : input.split("?")[0],
                jx: bata.url.includes("mgtv") ? 0 : 1,
                danmaku: "http://127.0.0.1:9978/proxy?do=danmu&site=js&url=" + input.split("?")[0]
            };
        } catch {
            input = {
                parse: 0,
                url: input.split("?")[0],
                jx: 1,
                danmaku: "http://127.0.0.1:9978/proxy?do=danmu&site=js&url=" + input.split("?")[0]
            };
        }
    }),
    一级: 'json:data.hitDocs;title;img;updateInfo||rightCorner.text;playPartId',
    二级: $js.toString(() => {
        fetch_params.headers.Referer = "https://www.mgtv.com";
        fetch_params.headers["User-Agent"] = MOBILE_UA;

        let videoId = input.split('video_id=')[1].split('&')[0];
        let infoUrl = `https://pcweb.api.mgtv.com/video/info?allowedRC=1&vid=${videoId}&type=b&_support=10000000`;
        let infoData = JSON.parse(request(infoUrl));

        if (infoData && infoData.data && infoData.data.info) {
            let detail = infoData.data.info.detail || {};
            VOD = {
                vod_name: infoData.data.info.title || "",
                type_name: detail.kind || "",
                vod_year: detail.releaseTime || "",
                vod_area: detail.area || "",
                vod_actor: detail.leader || "",
                vod_director: detail.director || "",
                vod_content: detail.story || "",
                vod_remarks: detail.updateInfo || ""
            };
            if (detail.img) VOD.vod_pic = detail.img;
        }

        let d = [];
        let html = request(input);
        let json = JSON.parse(html);
        let host = "https://www.mgtv.com";
        let ourl = json.data.list.length > 0 ? json.data.list[0].url : json.data.series[0].url;
        if (!/^http/.test(ourl)) ourl = host + ourl;

        fetch_params.headers["User-Agent"] = MOBILE_UA;
        html = request(ourl);
        if (html.includes("window.location =")) {
            ourl = pdfh(html, "meta[http-equiv=refresh]&&content").split("url=")[1];
            html = request(ourl);
        }

        try {
            let details = pdfh(html, ".m-details&&Html").replace(/h1>/, "h6>").replace(/div/g, "br");
            let actor = "",
                director = "",
                time = "";
            if (/播出时间/.test(details)) {
                actor = pdfh(html, "p:eq(5)&&Text").substr(0, 25);
                director = pdfh(html, "p:eq(4)&&Text");
                time = pdfh(html, "p:eq(3)&&Text");
            } else {
                actor = pdfh(html, "p:eq(4)&&Text").substr(0, 25);
                director = pdfh(html, "p:eq(3)&&Text");
                time = "已完结";
            }
            let _img = pd(html, ".video-img&&img&&src");
            let JJ = pdfh(html, ".desc&&Text").split("牛马简介：")[1];
            VOD.vod_name = VOD.vod_name || pdfh(html, ".vt-txt&&Text");
            VOD.type_name = VOD.type_name || pdfh(html, "p:eq(0)&&Text").substr(0, 6);
            VOD.vod_area = VOD.vod_area || pdfh(html, "p:eq(1)&&Text");
            VOD.vod_actor = VOD.vod_actor || actor;
            VOD.vod_director = VOD.vod_director || director;
            VOD.vod_remarks = VOD.vod_remarks || time;
            VOD.vod_pic = VOD.vod_pic || _img;
            VOD.vod_content = VOD.vod_content || JJ;
            if (!VOD.vod_name) VOD.vod_name = VOD.type_name;
        } catch (e) {
            log("获取影片信息发生错误:" + e.message);
        }

        function getRjpg(imgUrl, xs) {
            xs = xs || 3;
            let picSize = /jpg_/.test(imgUrl) ? imgUrl.split("jpg_")[1].split(".")[0] : false;
            let rjpg = false;
            if (picSize) {
                let a = parseInt(picSize.split("x")[0]) * xs;
                let b = parseInt(picSize.split("x")[1]) * xs;
                rjpg = a + "x" + b + ".jpg";
            }
            return /jpg_/.test(imgUrl) && rjpg ? imgUrl.replace(imgUrl.split("jpg_")[1], rjpg) : imgUrl;
        }

        if (json.data.total === 1 && json.data.list.length === 1) {
            let data = json.data.list[0];
            d.push({
                title: data.t4,
                desc: data.t2,
                pic_url: getRjpg(data.img),
                url: "https://www.mgtv.com" + data.url
            });
        } else if (json.data.list.length > 1) {
            for (let i = 1; i <= json.data.total_page; i++) {
                if (i > 1) json = JSON.parse(fetch(input.replace("page=1", "page=" + i), {}));
                json.data.list.forEach(function(data) {
                    if (data.isIntact == "1") {
                        d.push({
                            title: data.t4,
                            desc: data.t2,
                            pic_url: getRjpg(data.img),
                            url: "https://www.mgtv.com" + data.url
                        });
                    }
                });
            }
        } else {
            print(input + "暂无片源");
        }
        VOD.vod_play_from = "芒果TV";
        VOD.vod_play_url = d.map(function(it) {
            return it.title + "$" + it.url;
        }).join("#");
        setResult(d);
    }),
    搜索: $js.toString(() => {
        // 芒果 PC 搜索接口签名：signature = md5(secret + 按 key 排序的 query + secret)
        // query 值用 encodeURI 编码，空值参数剔除
        const MGT_SECRET = 'xHAa3YZflWLogZUOzl';
        const MGT_DID = 'e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b';

        function mgtSign(wd, pn) {
            let i, nonce = '';
            let p2 = function (x) { return x < 10 ? '0' + x : '' + x; };
            for (i = 0; i < 32; i++) nonce += Math.floor(Math.random() * 16).toString(16);
            let d = new Date();
            let ts = d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + 'T' +
                p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds()) + 'Z';
            let p = {
                allowedRC: '1', src: 'mgtv', did: MGT_DID, timestamp: ts, signVersion: '1',
                signNonce: nonce, q: wd, pn: '' + (pn || 1), pc: '10',
                uid: '', corr: '1', _support: '10000000'
            };
            let keys = Object.keys(p).filter(function (k) { return String(p[k]).trim() !== ''; }).sort();
            let qs = keys.map(function (k) { return k + '=' + encodeURI(String(p[k])); }).join('&');
            let raw = MGT_SECRET + qs + MGT_SECRET;
            let sig = (typeof md5 === 'function') ? md5(raw) : CryptoJS.MD5(raw).toString();
            return 'https://mobileso.bz.mgtv.com/pc/search/v2?' + qs + '&signature=' + sig;
        }

        let wd = '', pn = 1;
        try {
            let mq = input.match(/[?&]q=([^&]*)/);
            if (mq) wd = decodeURIComponent(mq[1]);
            let mp = input.match(/[?&]pn=(\d+)/);
            if (mp) pn = parseInt(mp[1]);
        } catch (e) {
            log('搜索参数解析: ' + e.message);
        }

        let json = null;
        try {
            json = JSON.parse(request(mgtSign(wd, pn)));
        } catch (e) {
            log('签名请求失败，回退原地址: ' + e.message);
            json = null;
        }
        if (!json || json.code !== 200) {
            try {
                json = JSON.parse(request(input));
            } catch (e) {
                log('搜索请求失败: ' + e.message);
                json = null;
            }
        }

        let d = [];
        let contents = (json && json.data && json.data.contents) || [];
        contents.forEach(function (c) {
            let info = c.data || {};
            // 剧集/电影直接给 sourceList，综艺(program)把每年一份放在 yearList 里
            let groups = (info.yearList && info.yearList.length) ? info.yearList : [info];
            groups.forEach(function (g) {
                if (!g || !g.sourceList) return;
                let src = null;
                for (let i = 0; i < g.sourceList.length; i++) {
                    let s = g.sourceList[i];
                    if (s.source === 'imgo' || /mgtv\.com/.test(s.url || '')) {
                        src = s;
                        break;
                    }
                }
                if (!src) return;
                let vid = src.vid || '';
                if (!vid) {
                    let m = (src.url || '').match(/\/(\d+)\.html/);
                    vid = m ? m[1] : '';
                }
                if (!vid) return;
                let desc = [];
                (g.desc || []).forEach(function (x) {
                    if (x && x.text) desc.push(x.label + ':' + x.text);
                });
                d.push({
                    title: (g.title || g.hitTitle || info.title || info.hitTitle || '').replace(/<B>|<\/B>/g, ''),
                    img: g.pic || info.pic || '',
                    desc: desc.join(' / '),
                    content: info.story || g.story || '',
                    url: vid
                });
            });
        });
        setResult(d);
    })
};

function getCommonFilter() {
    return [{
        "key": "chargeInfo",
        "name": "付费类型",
        "value": [{
                "n": "全部",
                "v": "all"
            },
            {
                "n": "免费",
                "v": "b1"
            },
            {
                "n": "vip",
                "v": "b2"
            },
            {
                "n": "VIP用券",
                "v": "b3"
            },
            {
                "n": "付费点播",
                "v": "b4"
            }
        ]
    }, {
        "key": "sort",
        "name": "排序",
        "value": [{
                "n": "最新",
                "v": "c1"
            },
            {
                "n": "最热",
                "v": "c2"
            },
            {
                "n": "知乎高分",
                "v": "c4"
            }
        ]
    }, {
        "key": "year",
        "name": "年代",
        "value": [{
                "n": "全部",
                "v": "all"
            },
            {
                "n": "2026",
                "v": "2026"
            },
            {
                "n": "2025",
                "v": "2025"
            },
            {
                "n": "2024",
                "v": "2024"
            },
            {
                "n": "2023",
                "v": "2023"
            },
            {
                "n": "2022",
                "v": "2022"
            },
            {
                "n": "2021",
                "v": "2021"
            },
            {
                "n": "2020",
                "v": "2020"
            },
            {
                "n": "2019",
                "v": "2019"
            },
            {
                "n": "2018",
                "v": "2018"
            },
            {
                "n": "2017",
                "v": "2017"
            },
            {
                "n": "2016",
                "v": "2016"
            },
            {
                "n": "2015",
                "v": "2015"
            },
            {
                "n": "2014",
                "v": "2014"
            },
            {
                "n": "2013",
                "v": "2013"
            },
            {
                "n": "2012",
                "v": "2012"
            },
            {
                "n": "2011",
                "v": "2011"
            },
            {
                "n": "2010",
                "v": "2010"
            },
            {
                "n": "2009",
                "v": "2009"
            },
            {
                "n": "2008",
                "v": "2008"
            },
            {
                "n": "2007",
                "v": "2007"
            },
            {
                "n": "2006",
                "v": "2006"
            },
            {
                "n": "2005",
                "v": "2005"
            },
            {
                "n": "2004",
                "v": "2004"
            }
        ]
    }];
}