var rule = {
    title: "8号影院",
    host: "http://www.bahaoyy.com",
    url: "/frim/fyfilter.html",
    searchUrl: "/search.php?page=fypage&searchword=**&searchtype=",
    searchable: 2,
    quickSearch: 0,
    filterable: 1,
    headers: { "User-Agent": "UC_UA" },
    class_parse: ".type-slide li:gt(0):lt(5);a&&Text;a&&href;.*/(.*?).html",
    play_parse: true,
    lazy: "",
    limit: 6,
    "推荐": "ul.stui-vodlist.clearfix;li;a&&title;.lazyload&&data-original;.pic-text&&Text;a&&href",
    double: true,
    "一级": ".stui-vodlist li;a&&title;a&&data-original;.pic-text&&Text;a&&href",
    "二级": { title: "h1--span&&Text;.data--span:eq(0)&&Text", img: ".stui-content__thumb .lazyload&&data-original", desc: ".data:eq(0)&&Text;;;.data--span:eq(2)&&Text;.data--span:eq(1)&&Text", content: ".desc&&Text", tabs: ".stui-pannel__head h3", lists: ".stui-content__playlist:eq(#id) li" },
    "搜索": "ul.stui-vodlist__media&&li;a&&title;.lazyload&&data-original;.text-muted&&Text;a&&href;.text-muted:eq(-1)&&Text",
    filter_url: "{{fl.cateId}}-fypage",
    filter: {
        "1": [
            {
                key: "cateId",
                name: "分类",
                value: [{ n: "全部", v: "1" }, { n: "动作", v: "5" }, { n: "爱情", v: "6" }, { n: "科幻", v: "7" }, { n: "恐怖", v: "8" }, { n: "喜剧", v: "10" }, { n: "剧情", v: "12" }, { n: "在线直播", v: "28" }]
            }
        ],
        "2": [
            {
                key: "cateId",
                name: "分类",
                value: [{ n: "全部", v: "2" }, { n: "国产剧", v: "13" }, { n: "港台剧", v: "14" }, { n: "欧美剧", v: "15" }, { n: "日韩剧", v: "16" }]
            }
        ]
    },
    filter_def: {
        "1": { cateId: "1" },
        "2": { cateId: "2" },
        "3": { cateId: "3" },
        "4": { cateId: "4" }
    }
};
