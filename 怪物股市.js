/*
 * NPC 腳本：怪物股市 (移除每日限制測試版)
 * @author Gemini
 * @version 20.1 (Test Version - No Daily Lockout)
 *
 * - 【測試修改】根據您的要求，完全移除了每日只能買/賣一次的 BossLog 限制。
 * - 現在可以對同一商品反覆進行買賣操作，方便測試。
 */

// ========== 【1. 腳本主要設定區】 ==========

// [重要] 價格刷新間隔時間（分鐘）
var refreshIntervalMinutes = 10;

// [重要] 用於儲存玩家個人股市數據的任務ID，請確保這個ID在您的伺服器中是未使用的！
var PLAYER_DATA_QUEST_ID = 77881;

// 股市主要設定
var 股市設定 = {
    // 交易貨幣: 0 = 楓幣, 1 = GASH點數, 2 = 楓葉點數
    交易貨幣類型: 0,
    // 出售功能: true = 開啟, false = 關閉
    開放出售: true,
    // 買入功能: true = 開啟, false = 關閉
    開放買入: true,
    // 價格倍率: 可用於調整貨幣單位
    價格倍率: 1,
    // 買入費率: 玩家買入時，額外收取的手續費百分比。例如 5 代表 5%
    買入手續費: 5
};

// 股市商品列表設定
var 股市商品 = [
    // 物品ID, 每日限量, 基礎價格, 價格浮動 (最終價格 = 基礎價格 + 0~浮動值)
    { 物品ID: 4000003, 每日限量: 5000, 基礎價格: 10, 價格浮動: 20 },
    { 物品ID: 4000000, 每日限量: 10000, 基礎價格: 5, 價格浮動: 10 }
    // 您可以在此新增更多商品...
];

// ========== 【設定結束】 ==========

var status = -1;
var selection1, selection2, selection3;
var marketData;
var tradeMode = 0; // 0=初始, 1=賣出, 2=買入

function start() {
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode == 1) {
        status++;
    } else {
        cm.dispose();
        return;
    }

    if (status == 0) {
        var currentTime = new Date().getTime();
        var refreshIntervalMillis = refreshIntervalMinutes * 60 * 1000;
        var playerDataString = cm.getPlayer().getInfoQuest(PLAYER_DATA_QUEST_ID);
        var playerLastUpdate = parseInt(playerDataString.split("|")[0]);

        if (isNaN(playerLastUpdate) || (currentTime - playerLastUpdate >= refreshIntervalMillis)) {
            playerDataString = generateRandomData(currentTime);
            cm.getPlayer().updateInfoQuest(PLAYER_DATA_QUEST_ID, playerDataString);
        }
        
        var dataPart = playerDataString.substring(playerDataString.indexOf("|") + 1);
        marketData = parseMarketData(dataPart);

        var text = "\t\t\t #v4031344# #e#b< 怪物股市 >#k#n #v4031344#\r\n\r\n";
        
        var currencyName, currencyIcon;
        switch (股市設定.交易貨幣類型) {
            case 0: currencyName = "楓幣"; currencyIcon = "#fUI/UIWindow.img/Item/BtCoin/normal/0#"; break;
            case 1: currencyName = "GASH點數"; currencyIcon = "#fUI/CashShop/CashItem/0#"; break;
            case 2: currencyName = "楓葉點數"; currencyIcon = "#fUI/CashShop/CashItem/0#"; break;
        }
        text += " 交易貨幣：" + currencyIcon + currencyName + " (價格每 " + refreshIntervalMinutes + " 分鐘刷新)\r\n";
        text += "#b#L999#<股市系統> 玩法說明#l#k\r\n";
        if (cm.getPlayer().isGM()) {
            text += "#r#L1000#刷新我的價格 [GM測試用]#l#k\r\n";
        }

        for (var i = 0; i < 股市商品.length; i++) {
            var itemId = 股市商品[i].物品ID;
            var currentPrice = marketData[itemId] ? (marketData[itemId].price * 股市設定.價格倍率) : "#r錯誤#k";
            text += "#b#L" + i + "##i" + itemId + ":##z" + itemId + "# #r當前單價：" + currentPrice + " #b[交易中心]#l\r\n";
        }
        cm.sendSimple(text);

    } else if (status == 1) {
        selection1 = selection;
        if (selection == 999) {
            var text = "#fUI/UIWindow.img/Quest/summary#\r\n\r\n";
            text += "#fUI/GuildBBS/GuildBBS/Emoticon/Basic/2# 市場價格每 " + refreshIntervalMinutes + " 分鐘隨機生成一次並鎖定。\r\n";
            text += "#fUI/GuildBBS/GuildBBS/Emoticon/Basic/2# 買入物品時，會收取 " + 股市設定.買入手續費 + "% 的手續費。\r\n";
            cm.sendOk(text);
            cm.dispose();
        } else if (cm.getPlayer().isGM() && selection == 1000) {
            cm.sendYesNo("這只會刷新您自己的價格，確定嗎？");
        } else {
            var selectedItem = 股市商品[selection1];
            var itemData = marketData[selectedItem.物品ID];
            if (!itemData) { cm.sendOk("此商品今日無價格資訊。"); cm.dispose(); return; }

            var currentItemCount = cm.itemQuantity(selectedItem.物品ID);
            var sellPrice = itemData.price * 股市設定.價格倍率;
            var buyPrice = Math.floor(sellPrice * (1 + 股市設定.買入手續費 / 100));
            var remainingLimit = itemData.limit;

            var text = "\t\t\t #v4031344# #e#b< 交易中心 >#k#n #v4031344#\r\n\r\n";
            text += "#i" + selectedItem.物品ID + ":# #z" + selectedItem.物品ID + "# #b(本輪剩餘交易量: " + remainingLimit + ")\r\n";
            text += "#r賣出價格: " + sellPrice + "\r\n";
            text += "#b買入價格: " + buyPrice + "\r\n";
            text += "您目前持有數量: " + currentItemCount + "\r\n\r\n";
            text += " #L1##b<< 我要賣出 >>#l #L2##b<< 我要買入 >>#l\r\n";
            cm.sendSimple(text);
        }

    } else if (status == 2) {
        selection2 = selection;
        var selectedItem = 股市商品[selection1];
        
        if (cm.getPlayer().isGM() && selection1 == 1000) {
            if (selection == 1) { 
                 var currentTime = new Date().getTime();
                 var playerDataString = generateRandomData(currentTime);
                 cm.getPlayer().updateInfoQuest(PLAYER_DATA_QUEST_ID, playerDataString);
                 cm.sendOk("已為您刷新個人價格。");
            }
            cm.dispose();
            return;
        }

        tradeMode = selection2; // 1=賣出, 2=買入
        var currentItemCount = cm.itemQuantity(selectedItem.物品ID);

        if (tradeMode == 1) {
            if (!股市設定.開放出售) { cm.sendOk("抱歉！目前伺服器禁止出售！"); cm.dispose(); return; }
            cm.sendGetNumber("請輸入您要賣出的數量：\r\n#k(您目前持有 " + currentItemCount + " 個)", 1, 1, 99999);
        } else if (tradeMode == 2) {
            if (!股市設定.開放買入) { cm.sendOk("抱歉！目前伺服器禁止買入！"); cm.dispose(); return; }
            cm.sendGetNumber("請輸入您想購買的數量：\r\n#k(您目前持有 " + currentItemCount + " 個)", 1, 1, 99999);
        }

    } else if (status == 3) {
        selection3 = selection;
        var selectedItem = 股市商品[selection1];
        var itemData = marketData[selectedItem.物品ID];
        var remainingLimit = itemData ? parseInt(itemData.limit) : 0;

        if (selection3 <= 0 || isNaN(selection3)) { cm.sendOk("請輸入有效的數量。"); cm.dispose(); return; }
        if (itemData && selection3 > remainingLimit) { cm.sendOk("交易數量已超出本輪限額！"); cm.dispose(); return; }

        var currencyName, playerBalance;
        switch (股市設定.交易貨幣類型) {
            case 0: currencyName = "楓幣"; playerBalance = cm.getPlayer().getMeso(); break;
            case 1: currencyName = "GASH點數"; playerBalance = cm.getPlayer().getCSPoints(1); break;
            case 2: currencyName = "楓葉點數"; playerBalance = cm.getPlayer().getCSPoints(2); break;
        }

        if (tradeMode == 1) { // 處理賣出
            if (!cm.getPlayer().haveItem(selectedItem.物品ID, selection3)) { 
                cm.sendOk("抱歉，您沒有足夠的物品可以賣出！"); 
                cm.dispose(); 
                return; 
            }
            
            var sellPrice = itemData.price * 股市設定.價格倍率;
            var totalGained = selection3 * sellPrice;

            cm.gainItem(selectedItem.物品ID, -selection3);
            if (股市設定.交易貨幣類型 === 0) cm.getPlayer().gainMeso(totalGained, true);
            else cm.getPlayer().modifyCSPoints(股市設定.交易貨幣類型, totalGained, true);

            updateStockItemLimit(selectedItem.物品ID, remainingLimit - selection3);
            // 【已移除】 cm.getPlayer().setBossLog("股市_賣出_" + selectedItem.物品ID);
            cm.sendOk("交易成功！\r\n您賣出了 "+selection3+" 個 #z" + selectedItem.物品ID + "#，獲得了 " + totalGained + " " + currencyName + "！");
            cm.dispose();

        } else if (tradeMode == 2) { // 處理買入
            var sellPrice = itemData.price * 股市設定.價格倍率;
            var buyPrice = Math.floor(sellPrice * (1 + 股市設定.買入手續費 / 100));
            var totalCost = selection3 * buyPrice;

            if (totalCost > playerBalance) { cm.sendOk("對不起，您的 " + currencyName + " 不足！"); cm.dispose(); return; }
            
            if (股市設定.交易貨幣類型 === 0) cm.getPlayer().gainMeso(-totalCost, true);
            else cm.getPlayer().modifyCSPoints(股市設定.交易貨幣類型, -totalCost, true);

            cm.gainItem(selectedItem.物品ID, +selection3);
            updateStockItemLimit(selectedItem.物品ID, remainingLimit - selection3);
            // 【已移除】 cm.getPlayer().setBossLog("股市_買入_" + selectedItem.物品ID);
            cm.sendOk("交易成功！\r\n您購買了 #v" + selectedItem.物品ID + "# " + selection3 + " 個！");
            cm.dispose();
        }
    }
}

// ========== 數據處理與輔助函數 (最終修正版) ==========
function parseMarketData(dataString) {
    var data = {};
    if (dataString == null || dataString == "" || dataString.indexOf("=") === -1) {
        for (var i = 0; i < 股市商品.length; i++) {
             var item = 股市商品[i];
             data[item.物品ID] = { price: item.基礎價格, limit: item.每日限量 };
        }
        return data;
    }
    var items = dataString.split("|");
    for (var i = 0; i < items.length; i++) {
        var parts = items[i].split("=");
        if (parts.length === 3) {
            data[parts[0]] = { price: parseInt(parts[1]), limit: parseInt(parts[2]) };
        }
    }
    return data;
}

function generateRandomData(time) {
    var dataParts = [];
    for (var i = 0; i < 股市商品.length; i++) {
        var item = 股市商品[i];
        var newPrice = Math.floor(Math.random() * item.價格浮動 + item.基礎價格);
        dataParts.push(item.物品ID + "=" + newPrice + "=" + item.每日限量);
    }
    return time + "|" + dataParts.join("|");
}

function updateStockItemLimit(itemId, newLimit) {
    var fullDataString = cm.getPlayer().getInfoQuest(PLAYER_DATA_QUEST_ID);
    var parts = fullDataString.split("|");
    var timePart = parts[0];
    var items = parts.slice(1);
    
    var found = false;
    for (var i = 0; i < items.length; i++) {
        var itemParts = items[i].split("=");
        if (parseInt(itemParts[0]) == itemId) {
            items[i] = itemParts[0] + "=" + itemParts[1] + "=" + newLimit;
            found = true;
            break;
        }
    }
    
    if (!found) {
        var itemData = marketData[itemId];
        if (itemData) {
            items.push(itemId + "=" + itemData.price + "=" + newLimit);
        }
    }

    cm.getPlayer().updateInfoQuest(PLAYER_DATA_QUEST_ID, timePart + "|" + items.join("|"));
}
