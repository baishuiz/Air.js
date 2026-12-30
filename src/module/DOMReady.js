;(function (Air) {
    var isReady = document.readyState === "complete";
    var readyHandleQueue = [];

    /** 移除就绪监听，按注册顺序执行回调。 */
    function readyHandle() {
        if (isReady) return;

        if (document.addEventListener) {
            document.removeEventListener("readystatechange", stateChangeHandle, false);
            document.removeEventListener("DOMContentLoaded", readyHandle, false);
            window.removeEventListener("load", readyHandle, false);
        } else {
            document.detachEvent("onreadystatechange", stateChangeHandle);
            window.detachEvent("onload", readyHandle);
        }

        var callback;
        while (callback = readyHandleQueue.shift()) {
            callback();
        }
        isReady = true;
    }

    function stateChangeHandle() {
        if (/loaded|complete/.test(document.readyState)) {
            readyHandle();
        }
    }

    // 在 head 中加载时还没有 body，不能通过 Beacon 插入 iframe 探测事件支持。
    if (!isReady) {
        if (document.addEventListener) {
            document.addEventListener("readystatechange", stateChangeHandle, false);
            document.addEventListener("DOMContentLoaded", readyHandle, false);
            window.addEventListener("load", readyHandle, false);
        } else {
            document.attachEvent("onreadystatechange", stateChangeHandle);
            window.attachEvent("onload", readyHandle);
            document.documentElement.doScroll && checkDoScroll();
        }
    }

    function checkDoScroll() {
        if (isReady) return;
        try {
            document.documentElement.doScroll("left");
        } catch (err) {
            setTimeout(checkDoScroll, 1);
            return
        }
        readyHandle();
    }

    function _domReady(fn) {
        if (isReady == true) {
            fn();
            return
        }
        readyHandleQueue.push(fn);

    }


    Air.base.attach("DOMReady",  _domReady);
})(Air);