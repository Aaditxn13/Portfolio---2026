// Footer scene: grass, wind and the little robot, built natively in the page.
//
// This replaces the old React/iframe build (asset/grass-footer-app and
// asset/grass-footer-dark-app). Every layer is a plain absolutely-positioned
// box on a 1440px artboard, exactly where the original Figma Motion scene had
// it; the art is a handful of small images in asset/footer-scene/{light,dark}.
// Motion (wind sway, the robot's drive, pointer nudge) is CSS in style.css
// under ".footer-scene", so it can be tuned there.
//
//   window.FooterScene.mount(host, theme)   build the scene for 'light'/'dark'
//
// Layout strings below were extracted from the original scene: numbers are
// px, written without the unit to keep the file small.
(function () {
    const BASE = 'asset/footer-scene/';
    const SCENES = {
        light: `<div class="fs" data-n="robot+grass" style="left:521.68;top:41.03;width:425.58;height:287.58"><div class="fs" data-n="17" style="left:89.03;top:31.97;width:155;height:90"><img class="fs-fill fs-contain" src="light/tuft-lime.png"></div><div class="fs" data-n="18" style="left:167.48;top:13.95;width:155;height:90"><img class="fs-fill fs-contain" src="light/tuft-lime.png"></div><div class="fs" data-n="16" style="left:81.03;top:100.06;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="robot" style="left:123.44;top:54.39;width:155.09;height:140.76"><img class="fs-fill" src="light/robot.png"></div><div class="fs" data-n="14" style="left:250.96;top:54.94;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="13" style="left:270.58;top:0;width:155;height:90"><img class="fs-fill fs-contain" src="light/tuft-lime.png"></div><div class="fs" data-n="12" style="left:91.02;top:153.97;width:155;height:90"><img class="fs-fill fs-contain" src="light/tuft-lime.png"></div><div class="fs" data-n="11" style="left:113.71;top:190.78;width:155;height:90"><img class="fs-fill fs-contain" src="light/tuft-lime.png"></div><div class="fs" data-n="10" style="left:6.39;top:197.58;width:155;height:90"><img class="fs-fill fs-contain" src="light/tuft-lime.png"></div><div class="fs" data-n="09" style="left:0;top:129.96;width:155;height:90;overflow:hidden"><img class="fs-fill fs-contain" src="light/tuft-lime.png"><div class="fs" data-n="grass dark" style="left:-38.29;top:40.47;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div></div><div class="fs" data-n="08" style="left:309.84;top:41.92;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="07" style="left:310.03;top:79.32;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="06" style="left:279.9;top:101.97;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="05" style="left:238.03;top:103.47;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="04" style="left:218.36;top:141.99;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="03" style="left:152;top:170.03;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="02" style="left:79.06;top:199.68;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="01" style="left:52.32;top:148.01;width:72;height:83"><img class="fs-fill" src="light/tuft-green.png"></div><div class="fs" data-n="grass light" style="left:-4.55;top:-31.07;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div><div class="fs" data-n="grass light" style="left:-333.25;top:-40.11;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div><div class="fs" data-n="grass light" style="left:-347.34;top:-38.69;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div><div class="fs" data-n="grass light" style="left:-252.3;top:111.86;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div><div class="fs" data-n="grass light" style="left:286.96;top:204.61;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div></div>
<div class="fs" data-n="grass dark" style="left:861.16;top:-24;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass light" style="left:919.94;top:77.88;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div>
<div class="fs" data-n="grass light" style="left:1120.08;top:74.92;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div>
<div class="fs" data-n="grass light" style="left:1209.27;top:174.11;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div>
<div class="fs" data-n="grass light" style="left:419.8;top:20.15;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="light/blades-lime.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1049.13;top:109.86;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1140.9;top:186.29;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1333.84;top:192.79;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1325.54;top:301.11;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1363.07;top:285;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1412.62;top:218.05;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:429.52;top:88.81;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:403.34;top:83.54;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:214.74;top:162.13;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:159.7;top:164.81;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:898.02;top:-27.75;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:930.95;top:-15.83;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1030.55;top:129.54;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:1118.25;top:199.05;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:365.78;top:36.36;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>
<div class="fs" data-n="grass dark" style="left:192.23;top:145.98;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="light/blades-green.svg"></div></div>`,
        dark: `<div class="fs" style="left:817.71;top:8.86;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:854.5;top:8.86;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:909.61;top:8.86;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1001.52;top:34.41;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1051.43;top:59.96;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:995.38;top:66.17;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:941.8;top:83.48;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:904.41;top:204.99;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:281.49;top:137.69;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:243.73;top:93.51;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:139.83;top:93.51;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:86.31;top:128.14;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:67.41;top:55.63;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:382.18;top:143.89;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" data-n="robot+grass" style="left:447.49;top:95.42;width:402.66;height:255.56"><div class="fs" style="left:192.87;top:29;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div><div class="fs" style="left:161.21;top:37.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:151.21;top:57.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" data-n="robot" style="left:197.62;top:0;width:155.09;height:140.76"><img class="fs-fill" src="dark/robot.png"><div class="fs" style="left:-46.41;top:97.48;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:-86.41;top:83.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:-116.21;top:78.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:-156.21;top:83.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:-176.41;top:94.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div></div><div class="fs" style="left:51.21;top:127.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:21.21;top:147.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:51.21;top:187.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:1.21;top:107.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:101.21;top:107.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:141.21;top:107.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:181.21;top:127.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:231.21;top:157.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:171.21;top:187.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:141.21;top:177.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:91.21;top:177.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:101.21;top:127.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:171.21;top:107.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:221.21;top:97.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:108.21;top:39.73;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:48.21;top:-0.27;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:217.38;top:131.73;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:238.11;top:131.73;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:258.11;top:101.73;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:123.54;top:168;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:155.13;top:153.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:184.84;top:146.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:101.21;top:187.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:161.21;top:187.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:184.84;top:184.05;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:221.63;top:184.05;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:102.21;top:127.78;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:221.21;top:187.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-a.png"></div><div class="fs" style="left:67.31;top:153.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div><div class="fs" style="left:81.21;top:175.01;width:69.8;height:86.56"><img class="fs-fill" src="dark/tuft-b.png"></div></div>
<div class="fs" style="left:65.63;top:-13.02;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:150.19;top:-7.57;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:12.84;top:-2.7;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:118.82;top:36.73;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" data-n="grass-dark-dark" style="left:356.93;top:-2.13;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:927.16;top:136.37;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:972.47;top:157.13;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:1008.52;top:125.28;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:1203.15;top:13.8;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:1143.76;top:13.8;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:1039.06;top:144.76;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:1222.19;top:207.59;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:36.37;top:248.92;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:-1.46;top:244.13;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:963.69;top:204.99;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:945.84;top:206.88;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:980.62;top:212.75;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1163.76;top:275.58;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1183.56;top:263.1;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1125.8;top:226.01;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1237.97;top:270.54;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1270.09;top:255.74;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:53.57;top:205.61;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:83.56;top:232.42;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:130.85;top:244.98;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:166.99;top:246.54;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:108.68;top:184.97;width:164.09;height:108.09"><div class="fs" style="left:-2;top:-1.99;width:168.09;height:112.08"><img class="fs-fill" src="dark/blades-b.svg"></div></div>
<div class="fs" style="left:1304.98;top:267.09;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1255.67;top:269.39;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:1213.07;top:271.33;width:69.8;height:86.56"><div class="fs" style="left:0;top:0;width:69.8;height:86.56;rotate:180deg;scale:1 -1"><div class="fs" style="left:0;top:0;width:69.8;height:86.56"><div class="fs" style="left:-2;top:-1.99;width:73.8;height:90.55"><img class="fs-fill" src="dark/blades-a.svg"></div></div></div></div>
<div class="fs" style="left:587.3;top:149.71;width:119.2;height:147.13"><div class="fs" style="left:-0.92;top:10.51;width:121.03;height:126.11;transform:matrix(1, 0, 0.176327, 1, 0, 0);rotate:10deg;scale:1 0.98"><div class="fs" style="left:0;top:0;width:121.03;height:126.11"><div class="fs" style="left:-14;top:-13.98;width:149.03;height:154.09"><img class="fs-fill" src="dark/beam.svg"></div></div></div></div>
<div class="fs" style="left:566.3;top:145.71;width:119.2;height:147.13"><div class="fs" style="left:-0.92;top:10.51;width:121.03;height:126.11;transform:matrix(1, 0, 0.176327, 1, 0, 0);rotate:10deg;scale:1 0.98"><div class="fs" style="left:0;top:0;width:121.03;height:126.11"><div class="fs" style="left:-14;top:-13.98;width:149.03;height:154.09"><img class="fs-fill" src="dark/beam.svg"></div></div></div></div>`
    };

    // Deterministic 0–1 pseudo-random per index, so sway timing varies
    // between tufts but is the same on every load.
    const rand = (i, salt) => {
        const x = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
        return x - Math.floor(x);
    };

    // How far the robot drives forward, in artboard px along its 2:1 axis
    // (x: -REACH, y: +REACH / 2). Also written to CSS as --rover-reach.
    const REACH = 46;

    // Parts layered over the robot image so it can feel alive: rolling tread
    // lines on the two visible tyres, hubs that spin, and eyelids that blink.
    // Positions are % of the 311×282 robot image (same in both themes).
    const RIG_PARTS =
        '<span class="fs-tread" style="left:57.2%;top:74.1%;width:18.7%;height:22.7%"></span>' +
        '<span class="fs-tread" style="left:80.7%;top:54.6%;width:18.7%;height:23%"></span>' +
        '<span class="fs-hub" style="left:67.5%;top:76.2%;width:7.7%;height:19.1%"><i><b></b></i></span>' +
        '<span class="fs-hub" style="left:90.7%;top:56.7%;width:7.7%;height:19.1%"><i><b></b></i></span>' +
        '<span class="fs-lid" style="left:20.1%;top:49.1%;width:7.2%;height:11.4%"></span>' +
        '<span class="fs-lid" style="left:33.3%;top:51.9%;width:7.2%;height:11.4%"></span>';

    const px = (el, prop) => parseFloat(el.style[prop]) || 0;

    // An element's box in artboard coordinates, from the inline layout.
    function boxOf(el, board) {
        let x = 0;
        let y = 0;
        for (let n = el; n && n !== board; n = n.parentElement) {
            x += px(n, 'left');
            y += px(n, 'top');
        }
        return { x, y, w: px(el, 'width'), h: px(el, 'height') };
    }

    // Grass drawn in front of the robot may only overlap the lower third of
    // its body, so nothing floats in front of its face as it drives. A tuft
    // whose blades reach only a little too high (at either end of the drive)
    // is nudged down and stays in front, which keeps the robot sitting in the
    // grass, wheels half hidden. A tuft that would need a big move is put
    // behind the robot instead. Tufts standing beside the robot that lean over
    // its upper body are slid sideways, away from it, so none hang over it.
    const MAX_NUDGE = 20;
    const MAX_SLIDE = 40;         // furthest a tuft beside the robot may be slid sideways
    const SIDE_OVERLAP_OK = 4;    // px a side tuft may still overlap the robot's edge
    function keepGrassOffTheBody(board, robot, cluster, tufts) {
        const r = boxOf(robot, board);
        const zones = [0, 1].map((t) => ({
            x1: r.x + r.w * 0.1 - REACH * t,
            x2: r.x + r.w * 0.9 - REACH * t,
            y1: r.y + (REACH / 2) * t,
            y2: r.y + r.h * 0.68 + (REACH / 2) * t
        }));
        tufts.forEach((el) => {
            if (!(robot.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
            const b = boxOf(el, board);
            // The blades: the tuft's box without its sparse edges and tips.
            const core = { x1: b.x + b.w * 0.18, x2: b.x + b.w * 0.82, y1: b.y + b.h * 0.12, y2: b.y + b.h };

            // A tuft standing beside the robot (its middle is outside the
            // robot's width) that leans over the upper half of the body is
            // slid sideways, away from the robot, until it clears it.
            let slide = 0;
            let beside = true;
            [0, 1].forEach((t) => {
                const left = r.x - REACH * t;
                const right = left + r.w;
                const top = r.y + (REACH / 2) * t;
                if (core.y2 <= top || core.y1 >= top + r.h * 0.5) return;   // not over the upper body
                const mid = b.x + b.w / 2;
                if (mid >= right) slide = Math.max(slide, right - b.x);
                else if (mid <= left) slide = Math.min(slide, left - (b.x + b.w));
                else beside = false;
            });
            if (beside && Math.abs(slide) > SIDE_OVERLAP_OK && Math.abs(slide) - SIDE_OVERLAP_OK <= MAX_SLIDE) {
                el.style.left = (px(el, 'left') + slide - Math.sign(slide) * SIDE_OVERLAP_OK) + 'px';
                return;
            }
            // How far the blades reach into the protected zone, at worst.
            let over = 0;
            zones.forEach((z) => {
                if (Math.min(core.x2, z.x2) - Math.max(core.x1, z.x1) <= 6) return;
                if (core.y2 <= z.y1) return;
                over = Math.max(over, z.y2 - core.y1);
            });
            if (over <= 6) return;
            if (over - 4 <= MAX_NUDGE) {
                el.style.top = (px(el, 'top') + over - 4) + 'px';
                return;
            }
            el.style.left = b.x + 'px';
            el.style.top = b.y + 'px';
            board.insertBefore(el, cluster);
        });
    }

    function build(theme) {
        const board = document.createElement('div');
        board.className = 'footer-scene__board footer-scene__board--' + theme;
        board.style.setProperty('--rover-reach', REACH + 'px');
        board.innerHTML = SCENES[theme]
            .replace(/(left|top|width|height):(-?[\d.]+)(?=[;"])/g, '$1:$2px')
            .replace(/src="/g, 'decoding="async" alt="" src="' + BASE);

        const robot = board.querySelector('[data-n="robot"]');
        const cluster = board.querySelector('[data-n="robot+grass"]');
        const top = Array.from(board.children);

        // Dark scene: the last two top-level layers are the headlight beams.
        const beams = theme === 'dark' ? top.slice(-2) : [];
        beams.forEach((el) => el.classList.add('fs-beam', 'fs-rover'));

        // Everything that is grass sways in the wind.
        const sway = [
            ...top.filter((el) => el !== cluster && !beams.includes(el)),
            ...(cluster ? Array.from(cluster.children).filter((el) => el !== robot) : []),
            ...(robot ? Array.from(robot.querySelectorAll(':scope > .fs')) : [])
        ];
        sway.forEach((el, i) => {
            el.classList.add('fs-sway');
            el.style.setProperty('--sway-t', (2.1 + rand(i, 1) * 1.1).toFixed(2) + 's');
            el.style.setProperty('--sway-d', (-rand(i, 2) * 3).toFixed(2) + 's');
        });

        if (robot && cluster) keepGrassOffTheBody(board, robot, cluster, sway);

        // The robot body drives as a rig (image + wheel and eye parts); grass
        // nested inside the robot's box stays planted.
        const body = robot && robot.querySelector(':scope > img');
        if (body) {
            const rig = document.createElement('div');
            rig.className = 'fs-rig fs-rover';
            robot.insertBefore(rig, body);
            rig.appendChild(body);
            rig.insertAdjacentHTML('beforeend', RIG_PARTS);
        }
        return board;
    }

    function mount(host, theme) {
        if (!host || !SCENES[theme]) return null;
        let board = host.querySelector('.footer-scene__board--' + theme);
        if (!board) {
            board = build(theme);
            host.appendChild(board);
        }
        return board;
    }

    window.FooterScene = { mount };
})();
