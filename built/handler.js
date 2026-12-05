/* পরীক্ষা রুম — Vercel serverless handler
   storage: Redis (TCP via REDIS_URL, or Upstash REST) — per-key records, exams auto-expire after 24 h */
const crypto = require('crypto');

const R_URL = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const R_TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const REDIS_URL = R_URL ? '' : (process.env.REDIS_URL || process.env.KV_URL || '');
const MIGRATE_FROM = process.env.MIGRATE_FROM !== undefined ? process.env.MIGRATE_FROM : 'https://extendsclass.com/api/json-storage/bin/aabdacc';
const EXAM_TTL = Math.max(3, parseInt(process.env.EXAM_TTL_SEC || '86400', 10) || 86400); // 24 h
const MAX_EXAMS = 5;
const TEACHER_CODE = String(process.env.TEACHER_CODE || '').trim();
/* ExtendsClass প্রতিক্রিয়ায় JSON-এর পরে প্রচারণা-বিরোধী HTML থাকে — শুধু JSON অংশ নাও */
function extractJson(text) {
  const i = text.search(/<!d/i);
  return i > 0 ? text.slice(0, i) : text;
}

const EXAMS = {"demo":{"title":"ডেমো সাধারণ জ্ঞান পরীক্ষা","durationSec":1800,"questions":[{"id":1,"q":"সৌরজগতের কেন্দ্রে কোনটি অবস্থিত?","options":["পৃথিবী","সূর্য","চাঁদ","মঙ্গল"],"answer":1,"explanation":"সূর্য সৌরজগতের কেন্দ্রে অবস্থিত এবং সব গ্রহ তার চারপাশে আবর্তন করে।"},{"id":2,"q":"পানির রাসায়নিক সংকেত কী?","options":["CO₂","O₂","H₂O","NaCl"],"answer":2,"explanation":"পানি দুটি হাইড্রোজেন পরমাণু ও একটি অক্সিজেন পরমাণু নিয়ে গঠিত — H₂O।"},{"id":3,"q":"মানবদেহের সবচেয়ে বড় অঙ্গ কোনটি?","options":["যকৃৎ","হৃদপিণ্ড","মস্তিষ্ক","ত্বক"],"answer":3,"explanation":"ত্বক মানবদেহের সবচেয়ে বড় অঙ্গ, যা পুরো শরীরকে ঢেকে রাখে।"},{"id":4,"q":"আলোর গতিবেগ প্রায় কত?","options":["৩ লক্ষ কিমি/সেকেন্ড","৩০ হাজার কিমি/সেকেন্ড","৩০০ কিমি/সেকেন্ড","৩০ লক্ষ কিমি/সেকেন্ড"],"answer":0,"explanation":"শূন্যস্থানে আলোর গতিবেগ প্রায় ৩ লক্ষ কিলোমিটার প্রতি সেকেন্ড।"},{"id":5,"q":"কম্পিউটারের মস্তিষ্ক বলা হয় কাকে?","options":["মনিটর","সিপিইউ","কীবোর্ড","প্রিন্টার"],"answer":1,"explanation":"সিপিইউ (Central Processing Unit) কম্পিউটারের মস্তিষ্ক — এটিই সব হিসাব ও নিয়ন্ত্রণ করে।"},{"id":6,"q":"পৃথিবীর উপর বস্তু পড়ার কারণ কোনটি?","options":["ঘর্ষণ বল","মাধ্যাকর্ষণ বল","চুম্বকীয় বল","স্থিতিস্থাপক বল"],"answer":1,"explanation":"পৃথিবীর মাধ্যাকর্ষণ বল বস্তুকে নিচে টেনে আনে, তাই বস্তু পড়ে।"},{"id":7,"q":"শরীরে রক্ত সঞ্চালন করে কোন অঙ্গ?","options":["যকৃৎ","ফুসফুস","হৃদপিণ্ড","কিডনি"],"answer":2,"explanation":"হৃদপিণ্ড পাম্পের মতো কাজ করে রক্তকে পুরো শরীরে সঞ্চালন করে।"},{"id":8,"q":"সালোকসংশ্লেষণের সময় গাছ কোন গ্যাস গ্রহণ করে?","options":["অক্সিজেন","নাইট্রোজেন","কার্বন ডাই-অক্সাইড","হাইড্রোজেন"],"answer":2,"explanation":"গাছ কার্বন ডাই-অক্সাইড ও পানি গ্রহণ করে আলোর সাহায্যে খাদ্য তৈরি করে এবং অক্সিজেন ত্যাগ করে।"},{"id":9,"q":"বাতির আবিষ্কারক কে?","options":["গ্রাহাম বেল","থমাস আলভা এডিসন","আইজ্যাক নিউটন","ম্যারি ক্যুরি"],"answer":1,"explanation":"থমাস আলভা এডিসন বাতির আবিষ্কারক — তিনি দীর্ঘসময় পরীক্ষা-নিরীক্ষার পর ব্যবহারযোগ্য বাতি তৈরি করেন।"},{"id":10,"q":"৭ + ৮ × ২ = ?","options":["২২","২৩","৩০","১৮"],"answer":1,"explanation":"আগে গুণ করি: ৮ × ২ = ১৬, তারপর যোগ: ৭ + ১৬ = ২৩।"},{"id":11,"q":"বাংলাদেশের রাজধানী কোন শহর?","options":["চট্টগ্রাম","ঢাকা","খুলনা","রাজশাহী"],"answer":1,"explanation":"বাংলাদেশের রাজধানী ঢাকা, যা দেশের প্রাণকেন্দ্রে অবস্থিত।"},{"id":12,"q":"পানির স্ফুটনাঙ্ক কত ডিগ্রি সেলসিয়াস?","options":["০°","৫০°","১০০°","২১২°"],"answer":2,"explanation":"স্বাভাবিক চাপে পানি ১০০° সেলসিয়াসে স্ফুটিত হয়।"},{"id":13,"q":"মানবদেহে মোট কয়টি হাড় থাকে?","options":["১৮৬টি","২০৬টি","২৫৬টি","৩০৬টি"],"answer":1,"explanation":"প্রাপ্তবয়স্ক মানুষের দেহে মোট ২০৬টি হাড় থাকে।"},{"id":14,"q":"বরফ কোন অবস্থার উদাহরণ?","options":["তরল","বায়বীয়","দৃঢ়","আয়নিক"],"answer":2,"explanation":"বরফ জলের দৃঢ় অবস্থা — এর নির্দিষ্ট আকৃতি ও আয়তন থাকে।"},{"id":15,"q":"সূর্য থেকে আলো পৃথিবীতে পৌঁছাতে প্রায় কত সময় লাগে?","options":["৮ সেকেন্ড","৮ মিনিট","৮ ঘণ্টা","৮ দিন"],"answer":1,"explanation":"সূর্যের আলো প্রায় ৮ মিনিট ২০ সেকেন্ডে পৃথিবীতে পৌঁছায়।"},{"id":16,"q":"গাছ সালোকসংশ্লেষণের ফলে কোন গ্যাস ত্যাগ করে?","options":["কার্বন ডাই-অক্সাইড","নাইট্রোজেন","হাইড্রোজেন","অক্সিজেন"],"answer":3,"explanation":"সালোকসংশ্লেষণে গাছ কার্বন ডাই-অক্সাইড গ্রহণ করে অক্সিজেন ত্যাগ করে।"},{"id":17,"q":"সৌরজগতের সবচেয়ে ছোট গ্রহ কোনটি?","options":["বুধ","শুক্র","মঙ্গল","নেপচুন"],"answer":0,"explanation":"বুধ সৌরজগতের সবচেয়ে ছোট ও সূর্যের নিকটতম গ্রহ।"},{"id":18,"q":"বিদ্যুৎ প্রবাহের একক কোনটি?","options":["ভোল্ট","ওয়াট","অ্যাম্পিয়ার","ওহম"],"answer":2,"explanation":"বিদ্যুৎ প্রবাহের একক অ্যাম্পিয়ার; ভোল্ট বিভব পার্থক্য এবং ওয়াট শক্তির একক।"},{"id":19,"q":"বাংলাদেশে গ্রীষ্মকালে কোন বায়ু বহে?","options":["উত্তর-পশ্চিম শীতল বায়ু","দক্ষিণ-পশ্চিম মৌসুমী বায়ু","পূর্ব প্রশান্ত বায়ু","আর্কটিক বায়ু"],"answer":1,"explanation":"গ্রীষ্মকালে দক্ষিণ-পশ্চিম মৌসুমী বায়ু বাংলাদেশে প্রবেশ করে বৃষ্টি নিয়ে আসে।"},{"id":20,"q":"নিচের কোনটি অম্ল?","options":["দুধ","লেবুর রস","কাঁচা কলার রস","ধরাসার পানি"],"answer":1,"explanation":"লেবুর রসে সাইট্রিক অম্ল থাকে, তাই এটি অম্ল। অন্যগুলো প্রায় ক্ষারীয় বা নিরপেক্ষ।"},{"id":21,"q":"WWW-এর পূর্ণরূপ কী?","options":["World Wide Web","Wireless Web World","Web World Wide","Wide Web Network"],"answer":0,"explanation":"WWW অর্থ World Wide Web — ইন্টারনেটে ওয়েবপৃষ্ঠার সমন্বয়।"},{"id":22,"q":"১ কিলোমিটার কত মিটার?","options":["১০০ মিটার","৫০০ মিটার","১০০০ মিটার","১০০০০ মিটার"],"answer":2,"explanation":"১ কিলোমিটার = ১০০০ মিটার।"},{"id":23,"q":"কোন রক্তগ্রুপকে সর্বজনীন দাতা বলা হয়?","options":["A পজিটিভ","B নেগেটিভ","AB পজিটিভ","O নেগেটিভ"],"answer":3,"explanation":"O নেগেটিভ রক্তগ্রুপের ব্যক্তি যেকোনো রক্তগ্রুপের ব্যক্তিকে রক্ত দিতে পারেন।"},{"id":24,"q":"নিচের কোনটি কম্পিউটারের ইনপুট ডিভাইস?","options":["মনিটর","কীবোর্ড","প্রিন্টার","স্পিকার"],"answer":1,"explanation":"কীবোর্ড দিয়ে ব্যবহারকারী তথ্য কম্পিউটারে পাঠান, তাই এটি ইনপুট ডিভাইস।"},{"id":25,"q":"পৃথিবী সূর্যের চারপাশে কোন আকৃতিতে আবর্তন করে?","options":["বৃত্তাকার","উপবৃত্তাকার","ত্রিভুজাকার","সরলরেখায়"],"answer":1,"explanation":"পৃথিবী উপবৃত্তাকার কক্ষপথে সূর্যের চারপাশে আবর্তন করে।"},{"id":26,"q":"পৃথিবীর সবচেয়ে বড় মহাসাগর কোনটি?","options":["আটলান্টিক","প্রশান্তমহাসাগর","ভারতীয় মহাসাগর","আর্কটিক মহাসাগর"],"answer":1,"explanation":"প্রশান্তমহাসাগর পৃথিবীর সবচেয়ে বড় ও গভীর মহাসাগর।"},{"id":27,"q":"মাধ্যাকর্ষণ সূত্র কে আবিষ্কার করেন?","options":["আলবার্ট আইনস্টাইন","আইজ্যাক নিউটন","গ্যালিলিও","আর্কিমিডিস"],"answer":1,"explanation":"স্যার আইজ্যাক নিউটন মাধ্যাকর্ষণ সূত্র ও গতিসূত্রের প্রতিষ্ঠা করেন।"},{"id":28,"q":"ডিএনএর দ্বিকোণী পিঁচড়া কাঠামো আবিষ্কার করেন কে?","options":["ওয়াটসন ও ক্রিক","মেন্ডেল","পাস্তুর","হার্ভি"],"answer":0,"explanation":"১৯৫৩ সালে জেমস ওয়াটসন ও ফ্রান্সিস ক্রিক ডিএনএর দ্বিকোণী পিঁচড়া কাঠামো আবিষ্কার করেন।"},{"id":29,"q":"এক ডজন কয়টি?","options":["১০টি","১২টি","১৪টি","২৪টি"],"answer":1,"explanation":"এক ডজন মানে ১২টি।"},{"id":30,"q":"সবচেয়ে হালকা মৌলিক পদার্থ কোনটি?","options":["হিলিয়াম","অক্সিজেন","হাইড্রোজেন","কার্বন"],"answer":2,"explanation":"হাইড্রোজেন পৃথিবীর সবচেয়ে হালকা ও সর্বাধিক প্রচলিত মৌলিক পদার্থ।"}]},"c10-math-ch10":{"title":"ক্লাস ১০ সাধারণ গণিত — অধ্যায় ১০: দূরত্ব ও উচ্চতা","durationSec":1800,"questions":[{"id":1,"q":"ভূতলের উপরের কোনো বিন্দুর ভূমির সমান্তরাল রেখার সাথে ভূ-রেখা যে কোণ উৎপন্ন করে, তাকে কী বলে?","options":["সমকোণ","উন্নতি কোণ","অবনতি কোণ","সূক্ষ্ম কোণ"],"answer":1,"explanation":"ভূ-তলের উপরের কোনো বিন্দুর ভূমির সমান্তরাল রেখার সাথে ভূ-রেখা যে কোণ উৎপন্ন করে তাই উন্নতি কোণ।"},{"id":2,"q":"ভূ-তলের উপরের কোনো বিন্দুর ভূমির সমান্তরাল রেখার নিচের দিকে ভূ-রেখার সাথে যে কোণ উৎপন্ন হয়, তাকে কী বলে?","options":["অবনতি কোণ","সমকোণ","উন্নতি কোণ","স্পর্শক কোণ"],"answer":0,"explanation":"সমান্তরাল রেখার নিচের দিকে ভূ-রেখার সাথে যে কোণ উৎপন্ন হয় তাকে অবনতি কোণ বলে।"},{"id":3,"q":"কোনো বস্তুর উন্নতি কোণ ৪৫° হলে তার উচ্চতা ও ছায়ার দৈর্ঘ্যের সম্পর্ক কী?","options":["উচ্চতা ছায়ার দ্বিগুণ","কোনোটিই নয়","ছায়া উচ্চতার দ্বিগুণ","উচ্চতা ও ছায়া সমান"],"answer":3,"explanation":"৪৫° কোণে tan৪৫° = ১, তাই লম্ব = ভুমি × ১ অর্থাৎ উচ্চতা ও ছায়া সমান হয়।"},{"id":4,"q":"উন্নতি কোণ ৩০° হলে ভুমি ও লম্বের তুলনা কী হবে?","options":["ভুমি > লম্ব","ভুমি = লম্ব","ভুমি < লম্ব","নির্ভর করে না"],"answer":0,"explanation":"tan৩০° = ১/√৩ ≈ ০.৫৭৭, অর্থাৎ লম্ব = ভুমি × ০.৫৭৭; তাই ভুমি লম্বের চেয়ে বড়।"},{"id":5,"q":"উন্নতি কোণ ৬০° হলে ভুমি ও লম্বের তুলনা কী হবে?","options":["ভুমি < লম্ব","ভুমি = লম্ব","ভুমি > লম্ব","নির্ভর করে না"],"answer":0,"explanation":"tan৬০° = √৩ ≈ ১.৭৩২, অর্থাৎ লম্ব = ভুমি × ১.৭৩২; তাই লম্ব ভুমির চেয়ে বড়।"},{"id":6,"q":"দিনের বেলা কোনো খুঁটির ছায়ার দৈর্ঘ্য শূন্য হলে সূর্যের উন্নতি কোণ কত?","options":["৩০°","৪৫°","৬০°","৯০°"],"answer":3,"explanation":"ছায়া শূন্য হলে বস্তুটি সূর্যের ঠিক নিচে থাকে — অর্থাৎ উন্নতি কোণ ৯০°।"},{"id":7,"q":"একটি মিনার থেকে ক্রমশ দূরে সরে গেলে মিনারের শীর্ষের উন্নতি কোণ কীভাবে পরিবর্তন হয়?","options":["সমান থাকে","দ্বিগুণ হয়","বাড়ে যায়","কমে যায়"],"answer":3,"explanation":"দূরত্ব বাড়লে tan θ = লম্ব/ভুমি এর মান কমে, তাই উন্নতি কোণ ক্রমশ কমে যায়।"},{"id":8,"q":"পাহাড়ের পাদদেশ থেকে শীর্ষের উন্নতি কোণ যদি ৩০° হয়, তবে শীর্ষ বিন্দু থেকে পাদদেশের অবনতি কোণ কত হবে?","options":["৩০°","৪৫°","৬০°","৯০°"],"answer":0,"explanation":"একই সমান্তরাল রেখা ও তির্যক রেখার সমানান্তর কোণ সমান হয় — উন্নতি ও অবনতি কোণ একই হবে (৩০°)।"},{"id":9,"q":"সমকোণী ত্রিভুজে tan θ কোন অনুপাত?","options":["অতিভুজ / লম্ব","লম্ব / অতিভুজ","ভুমি / লম্ব","লম্ব / ভুমি"],"answer":3,"explanation":"tan θ = লম্ব / ভুমি = কোণের বিপরীত পাশ / অব্যস্ত পাশ।"},{"id":10,"q":"সমকোণী ত্রিভুজে cot θ কোন অনুপাত?","options":["ভুমি / লম্ব","লম্ব / ভুমি","লম্ব / অতিভুজ","ভুমি / অতিভুজ"],"answer":0,"explanation":"cot θ = ভুমি / লম্ব — এটি tan θ এর বিপরীত।"},{"id":11,"q":"সূর্যের উন্নতি কোণ ৬০° হলে ১৫ মিটার উচ্চ একটি দন্ডের ছায়ার দৈর্ঘ্য কত?","options":["৫√৩ মিটার","৫ মিটার","১৫ মিটার","১০√৩ মিটার"],"answer":0,"explanation":"ছায়া = উচ্চতা / tan৬০° = ১৫/√৩ = (১৫×√৩)/৩ = ৫√৩ মিটার।"},{"id":12,"q":"একটি দন্ডের দৈর্ঘ্য ৩ মিটার এবং তার ছায়ার দৈর্ঘ্য √৩ মিটার হলে সূর্যের উন্নতি কোণ কত?","options":["৩০°","৪৫°","৯০°","৬০°"],"answer":3,"explanation":"tan θ = লম্ব/ভুমি = ৩/√৩ = √৩, তাই θ = ৬০°।"},{"id":13,"q":"উন্নতি কোণ ৪৫° হলে ১০ মিটার উচ্চতার একটি বস্তুর ছায়ার দৈর্ঘ্য কত হবে?","options":["৫ মিটার","১০ মিটার","১০√৩ মিটার","২০ মিটার"],"answer":1,"explanation":"৪৫° কোণে ছায়া = উচ্চতা = ১০ মিটার।"},{"id":14,"q":"ভূতল থেকে একটি গাছের চূড়ার উন্নতি কোণ ৬০° এবং গাছের গোড়া থেকে ঐ স্থানের দূরত্ব ২০ মিটার হলে গাছের উচ্চতা কত?","options":["২০ মিটার","১০ মিটার","২০√৩ মিটার","২০/√৩ মিটার"],"answer":2,"explanation":"উচ্চতা = ভুমি × tan৬০° = ২০ × √৩ = ২০√৩ মিটার।"},{"id":15,"q":"একটি ঘরের ছাদের কোনো বিন্দু থেকে ২০ মিটার দূরের ভূতলস্থ একটি বিন্দুর অবনতি কোণ ৩০° হলে ঘরের উচ্চতা কত?","options":["২০/৩ মিটার","২০√৩/৩ মিটার","১০ মিটার","২০√৩ মিটার"],"answer":1,"explanation":"উচ্চতা = ২০ × tan৩০° = ২০/√৩ = ২০√৩/৩ মিটার (প্রায় ১১.৫৫ মিটার)।"},{"id":16,"q":"ভূতলে একটি স্তম্ভের শীর্ষের উন্নতি কোণ প্রথমে ৬০°; ঐ স্থান থেকে ২৫ মিটার পিছিয়ে গেলে উন্নতি কোণ ৩০° হয়। স্তম্ভের উচ্চতা কত?","options":["২৫/২ মিটার","২৫/√৩ মিটার","২৫√৩ মিটার","২৫√৩/২ মিটার"],"answer":3,"explanation":"ধরি উচ্চতা h। tan৬০° ও tan৩০° ব্যবহার করে পাই h(√৩ − ১/√৩) = ২৫, অর্থাৎ h × ২/√৩ = ২৫ → h = ২৫√৩/২ মিটার।"},{"id":17,"q":"নদীর তীরে দাঁড়িয়ে অপর পাড়ের টাওয়ারের উন্নতি কোণ ৬০°; ৩২ মিটার পিছিয়ে গেলে উন্নতি কোণ ৩০° হয়। টাওয়ারের উচ্চতা কত?","options":["১৬ মিটার","১৬√৩ মিটার","৩২/√৩ মিটার","৩২√৩ মিটার"],"answer":1,"explanation":"h(√৩ − ১/√৩) = ৩২ → h × ২/√৩ = ৩২ → h = ১৬√৩ মিটার (প্রায় ২৭.৭১ মিটার)।"},{"id":18,"q":"একটি মিনারের পাদদেশ থেকে কিছু দূরে মিনার শীর্ষের উন্নতি কোণ ৩০° এবং মিনারের উচ্চতা ২৬ মিটার হলে ঐ স্থানটি মিনার থেকে কত দূরে?","options":["১৩√৩ মিটার","২৬/৩ মিটার","২৬√৩ মিটার","৫২ মিটার"],"answer":2,"explanation":"দূরত্ব = উচ্চতা / tan৩০° = ২৬/(১/√৩) = ২৬√৩ মিটার (প্রায় ৪৫.০৩ মিটার)।"},{"id":19,"q":"একটি টাওয়ারের উচ্চতা ৮ মিটার এবং টাওয়ার শীর্ষের উন্নতি কোণ ৬০° হলে টাওয়ার থেকে ঐ স্থানের দূরত্ব কত?","options":["৮√৩ মিটার","৮/৩ মিটার","৮√৩/৩ মিটার","৪ মিটার"],"answer":2,"explanation":"দূরত্ব = ৮ / tan৬০° = ৮/√৩ = ৮√৩/৩ মিটার।"},{"id":20,"q":"ঝড়ে একটি গাছ ভেঙে পড়ে; গাছের গোড়া থেকে ৬ মিটার দূরে শীর্ষ মাটিতে স্পর্শ করেছে এবং স্পর্শবিন্দু থেকে ভাঙা বিন্দুর অবনতি কোণ ৩০°। গাছটির মোট দৈর্ঘ্য কত ছিল?","options":["৪√৩ মিটার","৬ মিটার","৮ মিটার","৬√৩ মিটার"],"answer":3,"explanation":"ভাঙা বিন্দুর উচ্চতা = ৬ × tan৩০° = ২√৩ মিটার; ভাঙা অংশ = √((২√৩)² + ৬²) = √৪৮ = ৪√৩ মিটার; মোট দৈর্ঘ্য = ২√৩ + ৪√৩ = ৬√৩ মিটার।"},{"id":21,"q":"সূর্যের উন্নতি কোণ ৩০° হলে ১০ মিটার উচ্চতার একটি দন্ডের ছায়ার দৈর্ঘ্য কত?","options":["৫ মিটার","১০ মিটার","১০/√৩ মিটার","১০√৩ মিটার"],"answer":3,"explanation":"ছায়া = ১০ / tan৩০° = ১০ × √৩ = ১০√৩ মিটার।"},{"id":22,"q":"উন্নতি কোণ ৪৫° হলে ছায়ার দৈর্ঘ্য ১২ মিটার হলে বস্তুটির উচ্চতা কত?","options":["৬ মিটার","১২ মিটার","১২√৩ মিটার","২৪ মিটার"],"answer":1,"explanation":"৪৫° কোণে উচ্চতা = ছায়া = ১২ মিটার।"},{"id":23,"q":"সূর্যের উন্নতি কোণ ৩০° হলে ছায়ার দৈর্ঘ্য ১০√৩ মিটার হলে বস্তুটির উচ্চতা কত?","options":["১০/৩ মিটার","৫ মিটার","১০ মিটার","১০√৩ মিটার"],"answer":2,"explanation":"উচ্চতা = ছায়া × tan৩০° = ১০√৩ × ১/√৩ = ১০ মিটার।"},{"id":24,"q":"সূর্যের উন্নতি কোণ ৬০° হলে ছায়ার দৈর্ঘ্য ৫ মিটার হলে বস্তুটির উচ্চতা কত?","options":["৫/৩ মিটার","৫ মিটার","৫√৩/২ মিটার","৫√৩ মিটার"],"answer":3,"explanation":"উচ্চতা = ছায়া × tan৬০° = ৫ × √৩ = ৫√৩ মিটার।"},{"id":25,"q":"একটি টাওয়ারের শীর্ষের উন্নতি কোণ প্রথমে ৩০°; ২০ মিটার নিকটবর্তী হলে উন্নতি কোণ ৬০° হয়। টাওয়ারের উচ্চতা কত?","options":["১০ মিটার","১০√৩ মিটার","২০/√৩ মিটার","২০√৩ মিটার"],"answer":1,"explanation":"x = h√৩ এবং x − ২০ = h/√৩; বিয়োগ করে h(√৩ − ১/√৩) = ২০ → h × ২/√৩ = ২০ → h = ১০√৩ মিটার।"},{"id":26,"q":"একটি পাহাড়ের উচ্চতা ৬০ মিটার; পাহাড়ের শীর্ষ থেকে নদীর ওপরে নৌকার অবনতি কোণ ৩০° হলে নৌকাটি পাহাড়ের পাদদেশ থেকে কত দূরে?","options":["২০√৩ মিটার","৬০ মিটার","৬০√৩ মিটার","৩০√৩ মিটার"],"answer":2,"explanation":"দূরত্ব = ৬০ / tan৩০° = ৬০ × √৩ = ৬০√৩ মিটার।"},{"id":27,"q":"একটি দন্ডের উচ্চতা ও তার ছায়া দুটিই ১০ মিটার হলে সূর্যের উন্নতি কোণ কত?","options":["৩০°","৪৫°","৬০°","৯০°"],"answer":1,"explanation":"tan θ = ১০/১০ = ১ → θ = ৪৫°।"},{"id":28,"q":"কোনো বস্তুর উচ্চতা h এবং ছায়ার দৈর্ঘ্য ২h হলে সূর্যের উন্নতি কোণ কত?","options":["tan⁻¹(২)","৪৫°","৬০°","tan⁻¹(১/২)"],"answer":3,"explanation":"tan θ = h/২h = ১/২, তাই θ = tan⁻¹(১/২)।"},{"id":29,"q":"উন্নতি কোণ ৬০° হলে ছায়ার তুলনায় বস্তুটির উচ্চতা কেমন হয়?","options":["ছায়ার চেয়ে বেশি","ছায়ার অর্ধেক","ছায়ার সমান","ছায়ার চেয়ে কম"],"answer":0,"explanation":"উচ্চতা = ছায়া × tan৬০° = ছায়া × √৩ ≈ ছায়ার ১.৭৩২ গুণ, তাই বেশি।"},{"id":30,"q":"একটি স্তম্ভের উচ্চতা ১০√৩ মিটার এবং ছায়ার দৈর্ঘ্য ১০ মিটার হলে সূর্যের উন্নতি কোণ কত?","options":["৩০°","৪৫°","৬০°","৯০°"],"answer":2,"explanation":"tan θ = (১০√৩)/১০ = √৩ → θ = ৬০°।"}]}};
function getExam(room) {
  let e;
  if (room && room.exam && Array.isArray(room.exam.questions) && room.exam.questions.length) e = room.exam;
  else {
    const id = room && room.examId;
    if (!id || !EXAMS[id]) return null; // no exam yet — teacher must import or write one
    e = EXAMS[id];
  }
  // teacher's custom exam time (panel setting) overrides the source duration
  if (room && room.durationOverride && e.durationSec !== room.durationOverride) {
    e = Object.assign({}, e, { durationSec: room.durationOverride });
  }
  return e;
}
function examList() {
  return Object.keys(EXAMS).filter(id => id !== 'demo').map(id => ({
    id,
    title: EXAMS[id].title,
    totalQ: (EXAMS[id].questions || []).length,
    durationSec: EXAMS[id].durationSec || 1800
  }));
}

/* ---------- import exam from an external link (server-side fetch, no CORS) ---------- */
function stripTags(s) { return String(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
function balancedSlice(src, start) {
  let depth = 0, inStr = false, esc2 = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (inStr) { if (esc2) esc2 = false; else if (ch === '\\') esc2 = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  return null;
}
/* question picture: a data URL (new upload) or the 16-hex ref of a picture already stored with the exam */
const IMG_MAX = 140000; // chars of one data URL (~100 KB picture)
const IMG_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+\/]+=*$/;
function cleanImg(v) {
  if (v === undefined || v === null || v === '') return '';
  v = String(v);
  if (/^[a-f0-9]{16}$/.test(v)) return v;
  if (v.length <= IMG_MAX && IMG_RE.test(v)) return v;
  return null; // bad / too large
}
function validateQList(arr, fromRef) {
  if (!Array.isArray(arr) || !arr.length || arr.length > 60) return null;
  const questions = arr.map((x, i) => {
    if (!x || typeof x !== 'object') return null;
    const q = String(fromRef ? (x.t || x.q) : (x.q || x.t) || '').trim();
    const opts = x.o || x.options;
    const ans = Number(fromRef ? (x.a !== undefined ? x.a : x.answer) : (x.answer !== undefined ? x.answer : x.a));
    const expl = stripTags(fromRef ? (x.e || x.explanation || '') : (x.explanation || x.e || ''));
    if (!q || !Array.isArray(opts) || opts.length !== 4) return null;
    if (!Number.isInteger(ans) || ans < 0 || ans > 3) return null;
    const options = opts.map(o => String(o).trim()).filter(Boolean);
    if (options.length !== 4) return null;
    const img = cleanImg(x.img);
    if (img === null) return null;
    const out = { id: i + 1, q, options, answer: ans, explanation: expl.slice(0, 2000) };
    if (img) out.img = img;
    return out;
  });
  if (questions.some(q => !q)) return null;
  return questions;
}
function parseImported(text, contentType) {
  const trimmed = String(text || '').trim();
  let exam = null;
  // direct JSON {title, durationSec, questions:[...]}
  if (trimmed.startsWith('{')) {
    try {
      const j = JSON.parse(trimmed);
      if (j && Array.isArray(j.questions)) {
        const questions = validateQList(j.questions, false);
        if (questions) exam = { title: stripTags(j.title || 'Imported Exam').slice(0, 120) || 'Imported Exam', durationSec: clampDur(j.durationSec), questions };
      }
    } catch (e) { /* not json */ }
  }
  // HTML page with embedded array: var Q=[{t,o,a,...}] or "questions":[{q,options,...}]
  if (!exam) {
    let arr = null, ref = true;
    const mQ = trimmed.match(/\b(?:var\s+|const\s+|let\s+)?Q\s*=\s*\[/);
    if (mQ) {
      const lb = trimmed.indexOf('[', mQ.index + mQ[0].length - 1);
      if (lb >= 0) { try { arr = JSON.parse(balancedSlice(trimmed, lb) || 'null'); } catch (e) { arr = null; } }
    }
    if (!arr) {
      const mq = trimmed.match(/["']questions["']\s*:\s*\[/);
      if (mq) {
        const lb = trimmed.indexOf('[', mq.index + mq[0].length - 1);
        if (lb >= 0) { try { arr = JSON.parse(balancedSlice(trimmed, lb) || 'null'); ref = false; } catch (e) { arr = null; } }
      }
    }
    if (arr) {
      const questions = validateQList(arr, ref);
      if (questions) {
        let title = 'Imported Exam';
        const mt = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (mt) title = stripTags(mt[1]).slice(0, 120) || title;
        let durationSec = 1800;
        const md = trimmed.match(/TOTAL\s*=\s*(\d{3,5})/);
        if (md) durationSec = clampDur(+md[1]);
        exam = { title, durationSec, questions };
      }
    }
  }
  return exam;
}
function clampDur(n) {
  n = Number(n) || 1800;
  if (!Number.isFinite(n) || n < 60) n = 1800;
  if (n > 6 * 3600) n = 6 * 3600;
  return Math.round(n);
}
function sanitizeCustomExam(e) {
  if (!e || typeof e !== 'object') return { err: 'No exam provided' };
  const title = stripTags(e.title || 'My Exam').slice(0, 120) || 'My Exam';
  const durationSec = clampDur(e.durationSec);
  const qa = Array.isArray(e.questions) ? e.questions : [];
  const badImg = qa.findIndex(x => x && typeof x === 'object' && cleanImg(x.img) === null);
  if (badImg >= 0) return { err: 'Question ' + (badImg + 1) + ': the picture is too large or not an image — remove it and add it again' };
  const questions = validateQList(qa, false);
  if (!questions) return { err: 'Add 1–60 questions, each with exactly 4 options and one correct answer (0–3)' };
  return { exam: { title, durationSec, questions } };
}
function normCode(c) {
  return String(c || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function genCode() {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += alpha[Math.floor(Math.random() * alpha.length)];
  return s;
}
function sanitizeQuestions(exam) {
  return exam.questions.map(q => Object.assign({ id: q.id, q: q.q, options: q.options }, q.img ? { img: q.img } : {}));
}
function scoreAttempt(a, exam) {
  let correct = 0;
  for (const q of exam.questions) {
    if (a.answers && a.answers[q.id] !== undefined && Number(a.answers[q.id]) === q.answer) correct++;
  }
  a.correct = correct;
  a.wrong = exam.questions.length - correct;
}
function finalize(room, sid, mode, exam) {
  const a = room.attempts[sid];
  if (!a || a.status !== 'running') return null;
  const now = Date.now();
  scoreAttempt(a, exam);
  a.timeTaken = Math.max(0, Math.round((Math.min(now, a.endAt) - a.startedAt) / 1000));
  a.finishedAt = now;
  a.status = mode;
  return a;
}
function lazyCheck(room, sid, exam) {
  if (!exam) return;
  const a = room.attempts[sid];
  if (a && a.status === 'running' && Date.now() > a.endAt + 500) finalize(room, sid, 'auto', exam);
}
function lazyCheckAll(room, exam) {
  for (const sid in room.attempts) lazyCheck(room, sid, exam);
}
/* photo URL: with ?v= it is immutable; without (photo set after the exam) it is re-checked every 10 min */
function pfpUrl(pid, pv) { return pid ? '/api/students/pfp?id=' + pid + (pv ? '&v=' + pv : '') : ''; }
function leaderboard(room) {
  const rows = [];
  for (const sid in room.attempts) {
    const a = room.attempts[sid];
    if (a.status === 'submitted' || a.status === 'auto') {
      rows.push({
        name: a.name, correct: a.correct, wrong: a.wrong,
        pfp: pfpUrl(a.pid, a.pv), lvl: a.lvl || 0,
        timeTaken: a.timeTaken, finishedAt: a.finishedAt, auto: a.status === 'auto'
      });
    }
  }
  rows.sort((x, y) => (y.correct - x.correct) || (x.timeTaken - y.timeTaken) || (x.finishedAt - y.finishedAt));
  return rows;
}
/* rank of one attempt — same ordering as leaderboard() (0 = not submitted yet) */
function rankOf(room, sid) {
  const me = room.attempts && room.attempts[sid];
  if (!me || (me.status !== 'submitted' && me.status !== 'auto')) return 0;
  let rank = 1;
  for (const k in room.attempts) {
    if (k === sid) continue;
    const o = room.attempts[k];
    if (o.status !== 'submitted' && o.status !== 'auto') continue;
    const better = (o.correct > me.correct) ||
      (o.correct === me.correct && o.timeTaken < me.timeTaken) ||
      (o.correct === me.correct && o.timeTaken === me.timeTaken && o.finishedAt < me.finishedAt);
    if (better) rank++;
  }
  return rank;
}

/* ---------- gamification: XP, levels, streaks, achievements ---------- */
const ACH = {
  first: 'C', early: 'C', night: 'C', exams5: 'C',
  perfect: 'R', comeback: 'R', podium: 'R', streak3: 'R', consistent: 'R', century: 'R',
  speed: 'E', champion: 'E', exams20: 'E', streak7: 'E', scholar: 'E',
  hattrick: 'L'
};
const ACH_XP = { C: 25, R: 60, E: 120, L: 250 };
const dhakaDay = ts => Math.floor((ts + 6 * 3600000) / 86400000);
const dhakaHour = ts => new Date(ts + 6 * 3600000).getUTCHours();
function lvlFromXp(xp) { let L = 1; while (L < 50 && xp >= 40 * L * (L + 1)) L++; return L; }
function newGame() { return { xp: 0, exams: 0, correct: 0, perfect: 0, hi80: 0, streak: 0, best: 0, day: 0, ach: {}, done: [] }; }
function achXpOf(g) { let t = 0; for (const k in g.ach) t += ACH_XP[ACH[k]] || 0; return t; }
function totalXp(g) { return (g.xp || 0) + achXpOf(g); }
function unlock(g, id, ts, out) { if (ACH[id] && !g.ach[id]) { g.ach[id] = ts || Date.now(); if (out) out.push(id); } }
function bumpStreak(g, ts) {
  const d = dhakaDay(ts);
  if (g.day === d) return;
  g.streak = g.day === d - 1 ? g.streak + 1 : 1;
  g.day = d;
  if (g.streak > g.best) g.best = g.streak;
}
function unlockCounters(g, ts, out) {
  if (g.exams >= 1) unlock(g, 'first', ts, out);
  if (g.exams >= 5) unlock(g, 'exams5', ts, out);
  if (g.exams >= 20) unlock(g, 'exams20', ts, out);
  if (g.perfect >= 1) unlock(g, 'perfect', ts, out);
  if (g.hi80 >= 3) unlock(g, 'consistent', ts, out);
  if (g.correct >= 100) unlock(g, 'century', ts, out);
  if (g.best >= 3) unlock(g, 'streak3', ts, out);
  if (g.best >= 7) unlock(g, 'streak7', ts, out);
  if (lvlFromXp(totalXp(g)) >= 10) unlock(g, 'scholar', ts, out);
}
function unlockRanks(g, results, ts, out) {
  const top = results.filter(r => r.rank > 0 && r.rank <= 3);
  if (top.length) unlock(g, 'podium', ts, out);
  if (results.some(r => r.rank === 1)) unlock(g, 'champion', ts, out);
  if (top.length >= 3) unlock(g, 'hattrick', ts, out);
}
/* older accounts: rebuild progress from the saved results (oldest first) */
function ensureGame(acc) {
  if (acc.game) return acc.game;
  const g = newGame();
  const rs = (acc.results || []).slice().reverse();
  for (const r of rs) {
    if (g.done.includes(r.code)) continue;
    g.done.push(r.code);
    const pct = r.total ? r.correct / r.total : 0;
    g.exams++; g.correct += r.correct || 0;
    g.xp += 20 + (r.correct || 0) * 10;
    if (r.total && pct === 1) { g.perfect++; g.xp += 50; }
    if (pct >= 0.8) g.hi80++;
    bumpStreak(g, r.at || Date.now());
  }
  const now = Date.now();
  unlockCounters(g, now, null);
  unlockRanks(g, acc.results || [], now, null);
  unlockCounters(g, now, null);
  acc.game = g;
  return g;
}
function gameView(g) {
  const xp = totalXp(g);
  return {
    xp, level: lvlFromXp(xp),
    streak: dhakaDay(Date.now()) - g.day <= 1 ? g.streak : 0,
    best: g.best, exams: g.exams, correct: g.correct, perfect: g.perfect,
    ach: Object.assign({}, g.ach)
  };
}
/* called once per submitted attempt (inside the same idempotent block as history) */
function gameOnSubmit(acc, a, exam, code, rank) {
  const g = ensureGame(acc);
  const before = totalXp(g);
  const total = (exam && exam.questions.length) || 0;
  const pct = total ? a.correct / total : 0;
  const ts = a.finishedAt || Date.now();
  if (g.done.includes(code)) {
    return { repeat: true, earned: 0, parts: [], newAch: [], before, after: gameView(g) };
  }
  g.done.push(code); if (g.done.length > 300) g.done = g.done.slice(-300);
  const prev = (acc.results || [])[0];
  const parts = [{ k: 'Exam completed', v: 20 }];
  if (a.correct) parts.push({ k: 'Correct answers × 10', v: a.correct * 10 });
  if (total && pct === 1) parts.push({ k: 'Perfect score bonus', v: 50 });
  const durMs = (a.endAt || 0) - (a.startedAt || 0);
  const fast = pct >= 0.8 && durMs > 0 && a.timeTaken * 1000 <= durMs / 2;
  if (fast) parts.push({ k: 'Speed bonus', v: 30 });
  const earnedExam = parts.reduce((t, p) => t + p.v, 0);
  g.xp += earnedExam;
  g.exams++; g.correct += a.correct;
  if (total && pct === 1) g.perfect++;
  if (pct >= 0.8) g.hi80++;
  bumpStreak(g, ts);
  const out = [];
  if (fast) unlock(g, 'speed', ts, out);
  const h = dhakaHour(ts);
  if (h >= 22 || h < 4) unlock(g, 'night', ts, out);
  if (h >= 5 && h < 8) unlock(g, 'early', ts, out);
  if (prev && prev.total && pct - prev.correct / prev.total >= 0.3) unlock(g, 'comeback', ts, out);
  unlockRanks(g, [{ rank }].concat(acc.results || []), ts, out);
  unlockCounters(g, ts, out);
  const after = gameView(g);
  return { repeat: false, earned: after.xp - before, examXp: earnedExam, parts, newAch: out, before, after };
}
function resultPayload(a, exam) {
  return {
    status: a.status, name: a.name, startedAt: a.startedAt, endAt: a.endAt,
    finishedAt: a.finishedAt, timeTaken: a.timeTaken,
    correct: a.correct, wrong: a.wrong, total: exam.questions.length,
    answers: a.answers || {},
    questions: exam.questions.map(q => ({
      id: q.id, q: q.q, options: q.options, answer: q.answer, explanation: q.explanation, img: q.img || '',
      your: a.answers && a.answers[q.id] !== undefined ? a.answers[q.id] : null,
      ok: a.answers && a.answers[q.id] !== undefined && Number(a.answers[q.id]) === q.answer
    }))
  };
}
function sanitizeAnswers(body, exam) {
  const ans = {};
  if (body && typeof body.answers === 'object' && body.answers) {
    for (const k in body.answers) {
      const qid = parseInt(k, 10);
      const v = parseInt(body.answers[k], 10);
      if (exam.questions.some(q => q.id === qid) && v >= 0 && v <= 3) ans[qid] = v;
    }
  }
  return ans;
}

/* ---------- errors ---------- */
function httpErr(code, message, extra) { return Object.assign(new Error(message), { http: code, extra: extra || null }); }

/* ---------- Redis: TCP/TLS (REDIS_URL, e.g. Redis Cloud) or Upstash REST ---------- */
const net = require('net'), tls = require('tls');
function encCmd(a) {
  let out = '*' + a.length + '\r\n';
  for (const x of a) { const b = Buffer.byteLength(x); out += '$' + b + '\r\n' + x + '\r\n'; }
  return out;
}
/* parse one RESP value from buf at pos → [value, nextPos] or null if incomplete */
function respParse(buf, pos) {
  if (pos >= buf.length) return null;
  const nl = buf.indexOf('\r\n', pos);
  if (nl < 0) return null;
  const t = String.fromCharCode(buf[pos]), line = buf.toString('utf8', pos + 1, nl);
  let p = nl + 2;
  if (t === '+') return [line, p];
  if (t === '-') return [Object.assign(new Error(line), { redisErr: true }), p];
  if (t === ':') return [Number(line), p];
  if (t === '$') {
    const n = parseInt(line, 10);
    if (n < 0) return [null, p];
    if (buf.length < p + n + 2) return null;
    return [buf.toString('utf8', p, p + n), p + n + 2];
  }
  if (t === '*') {
    const n = parseInt(line, 10);
    if (n < 0) return [null, p];
    const arr = [];
    for (let i = 0; i < n; i++) { const r = respParse(buf, p); if (!r) return null; arr.push(r[0]); p = r[1]; }
    return [arr, p];
  }
  throw new Error('db bad reply type ' + t);
}
let RC = null; // reused across warm invocations
function redisConn() {
  if (RC && !RC.dead) return RC;
  const u = new URL(REDIS_URL);
  const opts = { host: u.hostname, port: +u.port || 6379 };
  const sock = u.protocol === 'rediss:' ? tls.connect(Object.assign({ servername: u.hostname }, opts)) : net.connect(opts);
  const c = { sock, q: [], buf: Buffer.alloc(0), dead: false };
  sock.setNoDelay(true);
  sock.setTimeout(15000, () => sock.destroy(new Error('db timeout')));
  const fail = e => {
    c.dead = true; if (RC === c) RC = null;
    const q = c.q; c.q = [];
    for (const w of q) w.rej(new Error('db unreachable: ' + (e && e.message || 'closed')));
  };
  sock.on('error', fail); sock.on('close', () => fail(new Error('connection closed')));
  sock.on('data', d => {
    c.buf = c.buf.length ? Buffer.concat([c.buf, d]) : d;
    let pos = 0;
    while (c.q.length) {
      const r = respParse(c.buf, pos);
      if (!r) break;
      pos = r[1];
      const w = c.q.shift();
      w.res(r[0]);
    }
    c.buf = pos >= c.buf.length ? Buffer.alloc(0) : c.buf.subarray(pos);
  });
  const send = a => new Promise((res, rej) => { c.q.push({ res, rej }); sock.write(encCmd(a)); });
  c.send = send;
  const user = decodeURIComponent(u.username || ''), pass = decodeURIComponent(u.password || '');
  c.ready = pass ? send(user && user !== 'default' ? ['AUTH', user, pass] : ['AUTH', pass]).then(r => { if (r instanceof Error) throw r; }) : Promise.resolve();
  c.ready.catch(() => {});
  RC = c;
  return c;
}
async function tcpCall(cmds) {
  let c = redisConn();
  try { await c.ready; } catch (e) { c.dead = true; RC = null; throw new Error('db auth failed: ' + e.message); }
  const out = await Promise.all(cmds.map(a => c.send(a)));
  return out;
}
async function rcall(body, pipe) {
  if (REDIS_URL) {
    const out = await tcpCall(pipe ? body : [body]);
    for (const x of out) if (x instanceof Error) throw new Error('db: ' + x.message);
    return pipe ? out : out[0];
  }
  if (!R_URL || !R_TOK) throw new Error('db not configured');
  let r;
  try {
    r = await fetch(R_URL + (pipe ? '/pipeline' : ''), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + R_TOK, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (e) { throw new Error('db unreachable: ' + e.message); }
  const t = await r.text();
  let j;
  try { j = JSON.parse(t); } catch (e) { throw new Error('db bad reply ' + r.status); }
  if (pipe) {
    if (!Array.isArray(j)) throw new Error('db ' + r.status + ': ' + (j && j.error || 'pipeline failed'));
    return j.map(x => { if (x && x.error) throw new Error('db: ' + x.error); return x ? x.result : null; });
  }
  if (!r.ok || (j && j.error)) throw new Error('db ' + r.status + ': ' + (j && j.error || ''));
  return j.result;
}
const R = (...a) => rcall(a.map(String), false);
const P = cmds => rcall(cmds.map(c => c.map(String)), true);
const jp = s => { if (s === null || s === undefined) return null; try { return JSON.parse(s); } catch (e) { return null; } };

/* write one hash field only while the exam still exists (never resurrects an expired exam) */
const HSETX = "if redis.call('HEXISTS', KEYS[1], 'meta') == 1 then redis.call('HSET', KEYS[1], ARGV[1], ARGV[2]) return 1 else return 0 end";

/* ---------- exam rooms: hash x:KEY → meta + one field per student (p:SID) ---------- */
const XK = k => 'x:' + k;
function roomFromFlat(key, flat) {
  if (!Array.isArray(flat) || !flat.length) return null;
  let meta = null;
  const players = {};
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const f = flat[i];
    if (f === 'meta') meta = jp(flat[i + 1]);
    else if (typeof f === 'string' && f.startsWith('p:')) { const p = jp(flat[i + 1]); if (p) players[f.slice(2)] = p; }
  }
  if (!meta) return null;
  const room = Object.assign({}, meta, { code: key, students: {}, attempts: {} });
  for (const sid in players) {
    const p = players[sid];
    room.students[sid] = { name: p.name, joinedAt: p.joinedAt, email: p.email || '', pid: p.pid || '', pv: p.pv || 0 };
    if (p.a) room.attempts[sid] = p.a;
  }
  return room;
}
async function loadRoom(key) {
  if (!/^[A-Z0-9]{3,10}$/.test(key)) return null;
  return roomFromFlat(key, await R('HGETALL', XK(key)));
}
/* only meta + one student (cheap — used by autosave) */
async function loadRoomOne(key, sid) {
  if (!/^[A-Z0-9]{3,10}$/.test(key)) return null;
  const [m, p] = await R('HMGET', XK(key), 'meta', 'p:' + sid);
  if (!m) return null;
  return roomFromFlat(key, p ? ['meta', m, 'p:' + sid, p] : ['meta', m]);
}
function metaOf(room) {
  return {
    parent: room.parent || '', exam: room.exam || null, examId: room.examId || '',
    durationOverride: room.durationOverride || 0, createdAt: room.createdAt, expAt: room.expAt || 0
  };
}
async function putField(key, field, val) {
  const ok = await R('EVAL', HSETX, 1, XK(key), field, JSON.stringify(val));
  if (!Number(ok)) throw httpErr(404, 'This exam has ended — exams are removed 24 hours after they are added');
}
async function putPlayer(room, sid) {
  const s = room.students[sid] || {};
  await putField(room.code, 'p:' + sid, { name: s.name, joinedAt: s.joinedAt, email: s.email || '', pid: s.pid || '', pv: s.pv || 0, a: room.attempts[sid] || null });
}
const putMeta = room => putField(room.code, 'meta', metaOf(room));

/* ---------- question pictures: hash xi:KEY → i:<sha256/16> = data URL; expires with the exam ---------- */
const XI = k => 'xi:' + k;
const IMG_TOTAL = 3000000; // new picture bytes in one save (keeps the request well under Vercel's 4.5 MB)
const imgHash = d => crypto.createHash('sha256').update(d).digest('hex').slice(0, 16);
/* data-URL pictures → refs; returns the new pictures {ref: dataUrl} (same picture twice is stored once) */
function pullImages(exam) {
  const add = {};
  let tot = 0;
  if (!exam) return add;
  for (const q of exam.questions) {
    if (!q.img || !q.img.startsWith('data:')) continue;
    const h = imgHash(q.img);
    if (!add[h]) { add[h] = q.img; tot += q.img.length; }
    q.img = h;
  }
  if (tot > IMG_TOTAL) throw httpErr(413, 'Too many pictures to save at once (' + Math.round(tot / 1024) + ' KB) — remove a few pictures and save again');
  return add;
}
/* store new pictures, drop refs that point at nothing, delete pictures no question uses any more */
async function syncImages(room, exam, add) {
  const key = room.code;
  add = add || {};
  const used = new Set(exam ? exam.questions.map(q => q.img).filter(Boolean) : []);
  const old = [...used].filter(h => !add[h]);
  if (old.length) {
    const have = await R('HMGET', XI(key), ...old.map(h => 'i:' + h));
    old.forEach((h, i) => { if (!have[i]) { used.delete(h); exam.questions.forEach(q => { if (q.img === h) delete q.img; }); } });
  }
  const hs = Object.keys(add);
  for (let i = 0; i < hs.length; i += 4) await P(hs.slice(i, i + 4).map(h => ['HSET', XI(key), 'i:' + h, add[h]]));
  const ttl = Math.ceil(((room.expAt || (Date.now() + EXAM_TTL * 1000)) - Date.now()) / 1000) + 60;
  const all = await R('HKEYS', XI(key));
  const gone = (all || []).filter(f => !used.has(String(f).slice(2)));
  if (gone.length) await R('HDEL', XI(key), ...gone);
  if (used.size) await R('EXPIRE', XI(key), Math.max(1, ttl));
}

/* ---------- teacher rooms (permanent): tr:CODE ---------- */
const TR = c => 'tr:' + c;
async function loadTRoom(code) {
  if (!/^[A-Z0-9]{3,10}$/.test(code)) return null;
  return jp(await R('GET', TR(code)));
}
function activeExams(tr) {
  const now = Date.now();
  return ((tr && tr.exams) || []).filter(e => e && e.expAt > now);
}
async function saveTRoom(tr) {
  tr.exams = activeExams(tr);
  await R('SET', TR(tr.code), JSON.stringify(tr));
}
function examSummary(key, room, exam) {
  return {
    key, title: exam ? exam.title : '', totalQ: exam ? exam.questions.length : 0,
    durationSec: (exam && exam.durationSec) || room.durationOverride || 1800,
    createdAt: room.createdAt, expAt: room.expAt
  };
}
async function syncSummary(room) {
  if (!room.parent) return null;
  const tr = await loadTRoom(room.parent);
  if (!tr) return null;
  const exam = getExam(room);
  const sum = examSummary(room.code, room, exam);
  const i = (tr.exams || []).findIndex(e => e.key === room.code);
  if (i >= 0) tr.exams[i] = sum; else (tr.exams = tr.exams || []).push(sum);
  await saveTRoom(tr);
  return sum;
}

/* ---------- room chat: list c:CODE (last 150), cv:CODE = last message id, cx:CODE = deleted ids ---------- */
let _lastId = 0;
function newMsgId() {
  let id = Date.now() * 100 + Math.floor(Math.random() * 100);
  if (id <= _lastId) id = _lastId + 1;
  _lastId = id;
  return id;
}
async function chatPush(code, msg) {
  msg.id = newMsgId();
  msg.t = Date.now();
  await P([['RPUSH', 'c:' + code, JSON.stringify(msg)], ['LTRIM', 'c:' + code, -150, -1], ['SET', 'cv:' + code, msg.id]]);
  return msg;
}
const fmtMin = s => Math.round((s || 1800) / 60);

/* ---------- auth ---------- */
const tokOf = (req, body) => String((req.headers && (req.headers['x-token'] || req.headers['X-Token'])) || (body && body.token) || '').slice(0, 100);
async function teacherSess(req, body) {
  const tok = tokOf(req, body);
  if (!tok || !/^[a-f0-9-]{20,}$/i.test(tok)) return null;
  const s = jp(await R('GET', 'ts:' + tok));
  if (!s || !s.email) return null;
  s.tok = tok;
  return s;
}
async function needTeacher(req, body) {
  const s = await teacherSess(req, body);
  if (!s) throw httpErr(401, 'Please log in to your teacher account again');
  return s;
}
function ownExam(sess, room) {
  if (!room || room.parent !== sess.room) throw httpErr(403, 'Only the teacher of this room can change this exam');
}
const scryptHash = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
const shaPass = (pw, salt) => crypto.createHash('sha256').update(salt + '::' + pw).digest('hex');
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 120;
const cleanName = (s, n) => String(s || '').trim().replace(/[<>]/g, '').replace(/\s+/g, ' ').slice(0, n || 40);
function sameSecret(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

/* ---------- import (server-side fetch, no CORS) ---------- */
async function importFromUrl(url) {
  url = String(url || '').trim();
  if (!/^https?:\/\//i.test(url)) throw httpErr(400, 'Enter a valid http(s) link');
  let parsed;
  try { parsed = new URL(url); } catch (e) { throw httpErr(400, 'Enter a valid http(s) link'); }
  const h = parsed.hostname.toLowerCase();
  const priv = h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '::1' || h === '[::1]' ||
    /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
  if (priv) throw httpErr(400, 'This link cannot be fetched');
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 9000);
  let text;
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctl.signal });
    if (!r.ok) throw httpErr(502, 'Link responded with HTTP ' + r.status);
    text = await r.text();
  } catch (e) {
    if (e.http) throw e;
    throw httpErr(502, 'Could not reach that link');
  } finally { clearTimeout(to); }
  if (text.length > 3000000) text = text.slice(0, 3000000);
  const exam = parseImported(text);
  if (!exam) throw httpErr(422, 'No valid MCQ questions found on that page');
  return exam;
}

/* ---------- one-time move of student accounts from the old JSON bin ---------- */
let _migDone = false;
async function ensureMigrated() {
  if (_migDone) return;
  if (!MIGRATE_FROM) { _migDone = true; return; }
  if (await R('GET', 'meta:mig')) { _migDone = true; return; }
  const lock = await R('SET', 'meta:migl', '1', 'NX', 'EX', '60');
  if (!lock) return;
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    let data;
    try {
      const r = await fetch(MIGRATE_FROM + '?nc=' + Date.now().toString(36), { signal: ctl.signal, headers: { 'Cache-Control': 'no-store' } });
      if (!r.ok) throw new Error('bin ' + r.status);
      data = JSON.parse(extractJson(await r.text()));
    } finally { clearTimeout(to); }
    const cmds = [];
    const st = (data && data.students) || {};
    for (const em in st) {
      const a = st[em];
      if (!a || !validEmail(em)) continue;
      if (!a.pid) a.pid = crypto.randomBytes(6).toString('hex');
      if (a.pfp && /^data:image\//.test(a.pfp)) { cmds.push(['SET', 'pf:' + a.pid, a.pfp, 'NX']); a.pv = a.pv || a.createdAt || 1; }
      delete a.pfp;
      cmds.push(['SET', 's:' + em, JSON.stringify(a), 'NX']);
    }
    const ss = (data && data.sessions) || {};
    for (const t in ss) if (ss[t] && st[ss[t].email]) cmds.push(['SET', 'ss:' + t, ss[t].email, 'NX']);
    for (let i = 0; i < cmds.length; i += 50) await P(cmds.slice(i, i + 50));
    await R('SET', 'meta:mig', String(Date.now()));
    _migDone = true;
  } catch (e) {
    console.error('MIGRATE_FAILED:', e.message);
    try { await R('DEL', 'meta:migl'); } catch (e2) {}
  }
}

/* ---------- views ---------- */
function panel(room, exam) {
  lazyCheckAll(room, exam);
  return {
    room: {
      code: room.code, parent: room.parent || '',
      examSource: !exam ? 'none' : (room.exam ? 'custom' : 'default'),
      examTitle: exam ? exam.title : '',
      durationSec: (exam && exam.durationSec) || room.durationOverride || 1800,
      totalQ: exam ? exam.questions.length : 0,
      createdAt: room.createdAt, expAt: room.expAt || 0,
      counts: { joined: Object.keys(room.students || {}).length, submitted: leaderboard(room).length }
    },
    leaderboard: leaderboard(room),
    live: liveList(room)
  };
}
/* who joined + what they are doing now (teacher Live tab) */
function liveList(room) {
  const out = [];
  const att = room.attempts || {};
  for (const sid in (room.students || {})) {
    const s = room.students[sid] || {};
    const a = att[sid];
    const done = !!(a && (a.status === 'submitted' || a.status === 'auto'));
    out.push({
      name: (a && a.name) || s.name || 'Student',
      status: done ? 'done' : (a ? 'writing' : 'joined'),
      answered: a && a.answers ? Object.keys(a.answers).length : 0,
      correct: done ? (a.correct || 0) : null,
      pfp: pfpUrl((a && a.pid) || s.pid, (a && a.pv) || s.pv),
      t: Math.max(s.joinedAt || 0, (a && (a.finishedAt || a.startedAt)) || 0)
    });
  }
  const rank = { writing: 0, joined: 1, done: 2 };
  out.sort((x, y) => (rank[x.status] - rank[y.status]) || (y.t - x.t));
  return out.slice(0, 150);
}
function counts(room) {
  if (!room) return { joined: 0, submitted: 0 };
  lazyCheckAll(room, getExam(room));
  return { joined: Object.keys(room.students || {}).length, submitted: leaderboard(room).length };
}

/* ---------- Web Push (VAPID + RFC 8291 aes128gcm) — zero dependencies ----------
   keys:  meta:vapid → {pub (base64url raw P-256), d (base64url private scalar)}
          pu:EMAIL   → JSON array of push subscriptions (max 6 devices)
          rm:CODE    → SET of student emails who added this room */
const b64u = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
let _vapid = null;
async function vapidKeys() {
  if (_vapid) return _vapid;
  let v = jp(await R('GET', 'meta:vapid'));
  if (!v || !v.pub || !v.d) {
    const ec = crypto.createECDH('prime256v1');
    ec.generateKeys();
    const cand = { pub: b64u(ec.getPublicKey()), d: b64u(ec.getPrivateKey()) };
    await R('SET', 'meta:vapid', JSON.stringify(cand), 'NX');
    v = jp(await R('GET', 'meta:vapid')) || cand;
  }
  const pubRaw = unb64u(v.pub);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(pubRaw.subarray(1, 33)), y: b64u(pubRaw.subarray(33, 65)), d: v.d };
  _vapid = { pub: v.pub, key: crypto.createPrivateKey({ key: jwk, format: 'jwk' }) };
  return _vapid;
}
function vapidAuth(endpoint, vk) {
  const aud = new URL(endpoint).origin;
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:poriksha-room@users.noreply.vercel.app' }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + claims), { key: vk.key, dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + head + '.' + claims + '.' + b64u(sig) + ', k=' + vk.pub;
}
/* encrypt one payload for one subscription (RFC 8291). salt/asKeys injectable for tests */
function wpEncrypt(sub, plaintext, salt, asEcdh) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const ec = asEcdh || (() => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return e; })();
  const asPub = ec.getPublicKey();
  const shared = ec.computeSecret(uaPub);
  salt = salt || crypto.randomBytes(16);
  const prkKey = hmac(auth, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(plaintext), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21);
  salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = asPub.length;
  return Buffer.concat([head, asPub, ct]);
}
const validSub = s => s && typeof s.endpoint === 'string' && (process.env.PUSH_TEST === '1' ? /^https?:\/\/[^\s]{10,800}$/ : /^https:\/\/[^\s]{10,800}$/).test(s.endpoint) &&
  s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' &&
  unb64u(s.keys.p256dh).length === 65 && unb64u(s.keys.auth).length >= 16;
async function sendPush(sub, payload, vk) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(sub.endpoint, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high', Authorization: vapidAuth(sub.endpoint, vk) },
      body: wpEncrypt(sub, JSON.stringify(payload))
    });
    return r.status;
  } catch (e) { return 0; } finally { clearTimeout(to); }
}
/* notify every student who added room CODE. Never throws; waits at most ~6 s */
async function pushRoom(code, payload) {
  try {
    const emails = (await R('SMEMBERS', 'rm:' + code)) || [];
    if (!emails.length) return 0;
    const lists = await P(emails.map(e => ['GET', 'pu:' + e]));
    const jobs = [];
    const vk = await vapidKeys();
    emails.forEach((em, i) => {
      const subs = jp(lists[i]) || [];
      if (!subs.length) return;
      jobs.push((async () => {
        const st = await Promise.all(subs.map(s => sendPush(s, payload, vk)));
        const keep = subs.filter((s, j) => st[j] !== 404 && st[j] !== 410);
        if (keep.length !== subs.length) await R('SET', 'pu:' + em, JSON.stringify(keep));
        return st.filter(x => x >= 200 && x < 300).length;
      })());
    });
    const all = Promise.all(jobs).then(a => a.reduce((x, y) => x + y, 0));
    return await Promise.race([all, new Promise(r => setTimeout(() => r(-1), 6000))]);
  } catch (e) { console.error('PUSH_FAILED:', e.message); return 0; }
}
const examPushPayload = (tr, key, exam) => ({
  title: '📢 New exam · ' + (tr.name || 'Teacher'),
  body: exam.title + ' — ' + exam.questions.length + ' questions · ' + fmtMin(exam.durationSec) + ' min. Open for 24 hours, start now!',
  url: '/#/r/' + tr.code, tag: 'exam-' + key, key
});

/* ---------- cookies: keep people logged in even if local storage is wiped ---------- */
const COOKIE_AGE = 400 * 24 * 3600; // browser maximum
function addCookie(res, name, val, age) {
  const c = name + '=' + encodeURIComponent(val) + '; Path=/; Max-Age=' + (age === undefined ? COOKIE_AGE : age) + '; HttpOnly; Secure; SameSite=Lax';
  const prev = res.getHeader && res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : [c]);
}
function cookieOf(req, name) {
  const h = String((req.headers && req.headers.cookie) || '');
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) { try { return decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { return ''; } }
  }
  return '';
}

/* ---------- room progress board (replaces the chat): read-only ----------
   lb:CODE  hash  email → {i,n,xp,lv,b,p,ex}   (members' standing, kept in sync)
   events go into the old chat list c:CODE as {r:'ev', e:'xp'|'lvl'|'badge'|'top'|'join', …}
*/
const LB = c => 'lb:' + c;
const lbId = email => crypto.createHash('sha1').update(String(email || '')).digest('hex').slice(0, 10);
function lbEntry(acc) {
  const g = gameView(ensureGame(acc));
  return { i: lbId(acc.email), n: acc.name || 'Student', xp: g.xp, lv: g.level, b: Object.keys(g.ach || {}).length, p: acc.pid && acc.pv ? pfpUrl(acc.pid, acc.pv) : '', ex: g.exams || 0 };
}
const lbSort = list => list.sort((a, b) => (b.xp - a.xp) || (b.b - a.b) || (b.ex - a.ex) || String(a.n).localeCompare(String(b.n)));
/* current standing of everyone who added this room (self-healing: backfills joiners, drops leavers) */
async function lbLoad(code) {
  const [flat, mem] = await P([['HGETALL', LB(code)], ['SMEMBERS', 'rm:' + code]]);
  const map = {};
  const f = Array.isArray(flat) ? flat : [];
  for (let i = 0; i + 1 < f.length; i += 2) { const v = jp(f[i + 1]); if (v) map[f[i]] = v; }
  const members = Array.isArray(mem) ? mem : [];
  const set = new Set(members);
  const missing = members.filter(e => !map[e]);
  const stale = Object.keys(map).filter(e => !set.has(e));
  if (missing.length) {
    const accs = await R('MGET', ...missing.map(e => 's:' + e));
    const cmds = [];
    missing.forEach((e, i) => { const a = jp((accs || [])[i]); if (a) { map[e] = lbEntry(a); cmds.push(['HSET', LB(code), e, JSON.stringify(map[e])]); } });
    if (cmds.length) await P(cmds);
  }
  if (stale.length) { stale.forEach(e => { delete map[e]; }); await R('HDEL', LB(code), ...stale); }
  return lbSort(Object.values(map));
}
const lbView = list => ({ total: list.length, top: list.slice(0, 30).map((x, k) => Object.assign({ rk: k + 1 }, x)) });

/* a student's standing changed → update every room they joined and post the events */
async function feedProgress(acc, info) {
  info = info || {};
  const codes = sRooms(acc).map(r => r.code);
  if (!codes.length) return;
  const me = lbEntry(acc);
  const base = { r: 'ev', i: me.i, n: me.n, p: me.p, lv: me.lv };
  for (const code of codes) {
    try {
      const before = await lbLoad(code);
      const oldTop = before[0] ? before[0].i : '';
      await R('HSET', LB(code), acc.email, JSON.stringify(me));
      const after = lbSort(before.filter(x => x.i !== me.i).concat([me]));
      const rk = after.findIndex(x => x.i === me.i) + 1;
      const evs = [];
      if (info.earned > 0) evs.push(Object.assign({ e: 'xp', xp: info.earned, tot: me.xp, rk, x: code === info.examRoom ? String(info.title || '').slice(0, 80) : '', m: me.n + ' earned +' + info.earned + ' XP' }, base));
      if (info.lvBefore && me.lv > info.lvBefore) evs.push(Object.assign({ e: 'lvl', m: me.n + ' reached Level ' + me.lv }, base));
      for (const id of info.newAch || []) evs.push(Object.assign({ e: 'badge', a: id, m: me.n + ' unlocked a new badge' }, base));
      if (after.length > 1 && after[0].i === me.i && oldTop && oldTop !== me.i) {
        const prev = before.find(x => x.i === oldTop);
        evs.push(Object.assign({ e: 'top', xp: me.xp, was: prev ? prev.n : '', m: '👑 ' + me.n + ' is now #1 in this room' }, base));
      }
      for (const ev of evs) await chatPush(code, ev);
      if (!evs.length) await R('SET', 'cv:' + code, newMsgId()); // board changed → clients refresh
    } catch (e) { console.error('feed', code, e && e.message); }
  }
}
/* name / photo changed → refresh the board entry silently */
async function feedRefresh(acc) {
  const me = JSON.stringify(lbEntry(acc));
  const codes = sRooms(acc).map(r => r.code);
  if (!codes.length) return;
  const cmds = [];
  for (const c of codes) cmds.push(['HSET', LB(c), acc.email, me], ['SET', 'cv:' + c, newMsgId()]);
  try { await P(cmds); } catch (e) { /* healed on next load */ }
}

/* ---------- 📷 MCQ scanner: photo of any page → questions (Google Gemini vision) ---------- */
const GEMINI_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
const GEMINI_BASE = (process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
const SCAN_PER_DAY = parseInt(process.env.SCAN_PER_DAY || '80', 10);
// Accuracy first. The strong models also return exact option boxes, which the app uses to match the
// coloured answer marks it finds in the photo pixels (see parts/scanmarks.part.js). Free-tier quotas are
// small per model (gemini-3-flash = 20 photos/day), so we fall through the list when a model is used up.
//  boxes: 'good' = boxes precise enough to trust the pixel marks, 'weak' = roughly right, false = unusable
//  hedge: if no answer after this many ms, start the next model in parallel (Gemini sometimes hangs)
const SCAN_MODELS = [
  ...(process.env.GEMINI_MODEL ? [{ m: process.env.GEMINI_MODEL, ms: 90000, hedge: 45000, boxes: 'good' }] : []),
  { m: 'gemini-3-flash-preview', think: 'low', ms: 80000, hedge: 45000, boxes: 'good' },
  { m: 'gemini-flash-latest', think: 'low', ms: 80000, hedge: 40000, boxes: 'good' },
  { m: 'gemini-3.5-flash', think: 'minimal', ms: 110000, hedge: 60000, boxes: 'good' },
  { m: 'gemini-3.5-flash-lite', think: 'low', ms: 50000, hedge: 25000, boxes: 'weak' },
  { m: 'gemini-3.1-flash-lite', ms: 45000, hedge: 20000, boxes: false },
  { m: 'gemini-flash-lite-latest', ms: 45000, hedge: 20000, boxes: false }
];
// text-only "teacher" that solves / double-checks answers that are not clearly marked on the page
const SOLVE_MODELS = [
  { m: 'gemini-3.5-flash-lite', think: 'high', ms: 90000, hedge: 45000 },
  { m: 'gemini-3.1-flash-lite', think: 'high', ms: 90000, hedge: 45000 },
  { m: 'gemini-flash-lite-latest', think: 'high', ms: 80000, hedge: 40000 },
  { m: 'gemini-3.1-flash-lite', ms: 45000, hedge: 25000 }
];
const scanTired = {}; // model → time until which its daily free quota is used up (per server instance)

const SCAN_PROMPT = `You are reading a photo of a page from a Bangladeshi school textbook, guide book, question paper, or a teacher's handwritten notebook.
Extract EVERY multiple-choice question (MCQ) that is visible, in reading order.

Rules:
- Copy the question and the options exactly in their original language (Bangla stays Bangla, English stays English). Never translate. Only fix obvious reading mistakes.
- The page is printed in narrow columns, so sentences wrap onto new lines. Join wrapped lines into normal sentences. Keep a line break only between separate statements (i, ii, iii), poem lines, or a passage and its question.
- Remove question numbers such as "১.", "১০)", "5.", "Q3" from the question text.
- Remove option labels such as "ক)", "(খ)", "গ.", "A.", "(b)", "c)" from the options.
- Write math with plain Unicode characters, never LaTeX: x², a³, √3, ∛8, ½ or 1/2, θ, π, 30°, ≤, ≥, ≠, ×, ÷, ±.
- options: in the printed order (normally 4). For EACH option give its text and "marked": true only if that option carries the answer mark on the page.
- "Multiple completion" questions (statements i, ii, iii followed by "নিচের কোনটি সঠিক?" / "Which one is correct?"): put the statements on separate lines inside the question text, and the choices (e.g. "i ও ii", "ii ও iii") as the options.
- Questions that share one passage / stem / table (introduced by a line like "উদ্দীপকটি পড়ে ২ ও ৩ নম্বর প্রশ্নের উত্তর দাও" or "নিচের তথ্যের আলোকে…"): drop that instruction line, but copy the passage itself at the start of EACH of those questions, then a line break, then the question.
- Answer marks: the correct option is usually shown by a filled / coloured dot or circle drawn ON its letter (ক খ গ ঘ / a b c d), often hiding the letter completely, or by a tick, underline or highlight. The option whose letter is hidden or covered by the mark is the marked one — look at which letter is MISSING from the sequence ক খ গ ঘ for that question. Options are often printed in two columns (ক গ on the left, খ ঘ on the right, or ক খ in row 1 and গ ঘ in row 2): decide by position carefully.
- box: for EACH option, its bounding box on the photo as [ymin, xmin, ymax, xmax] scaled 0-1000, covering the option label (ক/খ/গ/ঘ, or the mark that hides it) and the option text. Be precise — the boxes are used to locate the answer marks.
- answer: 0-based index of the correct option (the same option that has marked = true).
  * If the page shows the answer (tick ✓, circle, underline, bold, highlight, "উত্তর: খ", "Ans: c", or an answer key printed on the same page) use it and set answerSource = "marked".
  * Otherwise solve the question yourself and set answerSource = "solved".
  * If you really cannot decide, set answer = -1 and answerSource = "none".
- explanation: only when answerSource is "solved" — one short line explaining why. Otherwise "".
- figure: if the question (or the passage / stem it shares) includes a DRAWING — geometry figure (triangle, circle, angles…), graph, chart, Venn diagram, number line, circuit, map, picture, or a table printed as a drawing — give its bounding box on the photo as [ymin, xmin, ymax, xmax] scaled 0-1000. The box must contain the whole drawing with ALL its labels (letters, numbers, angles, lengths, captions such as "চিত্র") and nothing else: no question text, no options, no other question. If several questions share one drawing, give the same box to each of them. If there is no drawing, figure = []. Keep words like "চিত্রে" / "In the figure" in the question text.
  * If the OPTIONS themselves are drawings, put all of them inside the figure box and write the options as the labels shown (e.g. ক, খ, গ, ঘ).
- unsure = true if any word of the question or options was hard to read, the photo is cut off, or the drawing is cut off at the edge of the photo.
- Ignore everything that is not an MCQ (creative questions, short questions, headings, page numbers).
- If there are no MCQs in the photo, return an empty list and write a short reason in "note" (in English).`;

const SCAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          q: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'OBJECT', properties: { text: { type: 'STRING' }, marked: { type: 'BOOLEAN' }, box: { type: 'ARRAY', items: { type: 'INTEGER' } } }, required: ['text', 'marked', 'box'] } },
          answer: { type: 'INTEGER' },
          answerSource: { type: 'STRING', enum: ['marked', 'solved', 'none'] },
          explanation: { type: 'STRING' },
          figure: { type: 'ARRAY', items: { type: 'INTEGER' } },
          unsure: { type: 'BOOLEAN' }
        },
        required: ['q', 'options', 'answer', 'answerSource']
      }
    },
    note: { type: 'STRING' }
  },
  required: ['questions']
};

function scanParseJson(txt) {
  let s = String(txt || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(s); } catch (e) { /* try to cut out the object */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { /* fallthrough */ } }
  return null;
}

const scanClean = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const stripLabel = s => s.replace(/^\s*(?:\(?\s*(?:[কখগঘঙ]|[a-eA-E]|[ivx]{1,3})\s*[\).:।]|[কখগঘঙ]\s+)\s*/, '');
const stripNum = s => s.replace(/^\s*(?:Q\.?\s*)?[\(]?[0-9০-৯]{1,3}\s*[\).:।]\s*/, '');

function scanNormalize(raw) {
  const list = Array.isArray(raw && raw.questions) ? raw.questions : [];
  const out = [];
  for (const it of list.slice(0, 60)) {
    if (!it || typeof it !== 'object') continue;
    const q = scanClean(stripNum(String(it.q || '')), 2000);
    const rawOpts = (Array.isArray(it.options) ? it.options : []).map(o => (o && typeof o === 'object') ? { t: String(o.text || ''), k: !!o.marked, b: o.box } : { t: String(o || ''), k: false });
    let opts = [], boxes = [], markedAt = -1;
    rawOpts.forEach(o => {
      const t = scanClean(stripLabel(o.t), 500); if (t === '') return;
      if (o.k && markedAt < 0) markedAt = opts.length; else if (o.k) markedAt = -2;
      opts.push(t);
      boxes.push(Array.isArray(o.b) && o.b.length === 4 && o.b.every(v => Number.isFinite(+v)) ? o.b.map(v => Math.max(0, Math.min(1000, Math.round(+v)))) : null);
    });
    if (!q && !opts.length) continue;
    let unsure = !!it.unsure;
    let answer = Number.isInteger(it.answer) ? it.answer : parseInt(it.answer, 10);
    let src = ['marked', 'solved', 'none'].includes(it.answerSource) ? it.answerSource : 'solved';
    if (markedAt >= 0) { if (src === 'marked' && answer !== markedAt) unsure = true; answer = markedAt; src = 'marked'; } // per-option mark wins
    else if (markedAt === -2) unsure = true; // two options look marked
    if (opts.length !== 4) unsure = true;
    if (opts.length > 4) {
      // keep the correct one inside the first four if needed
      if (answer >= 4 && answer < opts.length) { opts = opts.slice(0, 3).concat(opts[answer]); boxes = boxes.slice(0, 3).concat([boxes[answer]]); answer = 3; }
      else { opts = opts.slice(0, 4); boxes = boxes.slice(0, 4); }
    }
    while (opts.length < 4) { opts.push(''); boxes.push(null); }
    if (!(answer >= 0 && answer < 4) || !opts[answer]) { answer = -1; src = 'none'; }
    if (!q) unsure = true;
    // figure box [ymin,xmin,ymax,xmax] 0-1000 → the client crops the drawing from its own copy of the photo
    let fig = null;
    if (Array.isArray(it.figure) && it.figure.length === 4 && it.figure.every(v => Number.isFinite(+v))) {
      const f = it.figure.map(v => Math.max(0, Math.min(1000, Math.round(+v))));
      if (f[0] > f[2]) [f[0], f[2]] = [f[2], f[0]];
      if (f[1] > f[3]) [f[1], f[3]] = [f[3], f[1]];
      if (f[2] - f[0] >= 15 && f[3] - f[1] >= 15) fig = f;
    }
    out.push({ q, options: opts, answer, src, unsure, explanation: src === 'solved' ? scanClean(it.explanation, 600) : '', boxes, mk: markedAt >= 0 && markedAt < 4 && opts[markedAt] ? markedAt : -1, fig });
  }
  return out;
}

async function geminiCall(model, body, ms, ctl) {
  ctl = ctl || new AbortController();
  const tm = setTimeout(() => ctl.abort(), Math.max(5000, Math.min(ms || 100000, 150000)));
  try {
    const r = await fetch(GEMINI_BASE + '/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
      body: JSON.stringify(body)
    });
    const txt = await r.text();
    let data = null; try { data = JSON.parse(txt); } catch (e) { /* not json */ }
    return { status: r.status, data, txt };
  } finally { clearTimeout(tm); }
}

/* Run one job over a model list: first success wins. A model that hangs gets a 2nd model started in
   parallel after cfg.hedge ms; used-up / busy / missing models are skipped. makeBody(cfg) → request,
   parse(text) → value or null. Resolves { model, cfg, value }. */
function geminiRun(models, makeBody, parse, budgetMs) {
  const t0 = Date.now(), BUDGET = budgetMs || 240000; // stay well inside the 300 s function limit
  const now = Date.now();
  const queue = models.filter(c => !(scanTired[c.m] > now));
  if (!queue.length) queue.push(...models.slice(-1));
  async function attempt(cfg, ctl, ms) {
    const model = cfg.m;
    let r;
    try { r = await geminiCall(model, makeBody(cfg), ms, ctl); }
    catch (e) { return { msg: e.name === 'AbortError' ? 'The AI took too long — try again' : 'Could not reach the AI service' }; }
    const err = (r.data && r.data.error) || null;
    const emsg = String((err && err.message) || '');
    if (r.status === 200 && r.data) {
      const cand = (r.data.candidates || [])[0];
      const parts = (cand && cand.content && cand.content.parts) || [];
      const text = parts.filter(p => p && typeof p.text === 'string' && !p.thought).map(p => p.text).join('');
      const value = parse(text);
      if (value == null) {
        const why = (cand && cand.finishReason) || (r.data.promptFeedback && r.data.promptFeedback.blockReason) || '';
        return { msg: why === 'SAFETY' || why === 'PROHIBITED_CONTENT' ? 'The AI refused to read this photo' : 'The AI answer could not be read' };
      }
      return { ok: true, value: { model, cfg, value } };
    }
    // this model does not accept the thinking setting → try it once more without
    if (r.status === 400 && cfg.think && /think/i.test(emsg)) return { retry: Object.assign({}, cfg, { think: undefined }) };
    // the key itself is wrong → no point trying other models
    if (r.status === 400 && /api key|API_KEY_INVALID/i.test(emsg)) return { fatal: httpErr(502, 'The Gemini API key is not valid — the app owner needs to check it') };
    if (r.status === 403 && !/model/i.test(emsg)) return { fatal: httpErr(502, 'The Gemini API key is blocked or the API is not enabled — the app owner needs to check it') };
    if (r.status === 429) {
      if (/PerDay|per day/i.test(r.txt || '')) scanTired[model] = Date.now() + 3 * 3600e3;
      return { msg: 'The free AI limit is used up for now — wait a minute and try again' };
    }
    if (r.status === 404) { scanTired[model] = Date.now() + 24 * 3600e3; return { msg: 'AI model not available' }; }
    if (r.status === 503) return { msg: 'The AI is very busy right now — try again in a minute' };
    return { msg: 'AI error ' + r.status + (emsg ? ': ' + emsg.slice(0, 140) : '') };
  }
  return new Promise((resolve, reject) => {
    const inflight = new Set();
    let done = false, lastMsg = '';
    const finish = (err, val) => {
      if (done) return; done = true;
      inflight.forEach(x => { clearTimeout(x.hedge); try { x.ctl.abort(); } catch (e) { /* ignore */ } });
      if (err) reject(err); else resolve(val);
    };
    const launch = () => {
      if (done) return;
      const left = BUDGET - (Date.now() - t0);
      if (!queue.length || left < 15000) { if (!inflight.size) finish(httpErr(502, lastMsg || 'The AI could not read the photo — try again')); return; }
      const cfg = queue.shift();
      const rec = { ctl: new AbortController(), hedge: null };
      inflight.add(rec);
      rec.hedge = setTimeout(() => { if (!done && inflight.size < 2) launch(); }, cfg.hedge || 20000);
      attempt(cfg, rec.ctl, Math.min(left, cfg.ms || 90000)).then(res => {
        clearTimeout(rec.hedge); inflight.delete(rec);
        if (done) return;
        if (res.ok) return finish(null, res.value);
        if (res.fatal) return finish(res.fatal);
        if (res.retry) queue.unshift(res.retry);
        if (res.msg) lastMsg = res.msg;
        if (inflight.size < 2) launch();
      }, e => { clearTimeout(rec.hedge); inflight.delete(rec); lastMsg = String(e && e.message || e); if (!done && inflight.size < 2) launch(); });
    };
    launch();
  });
}

async function scanImage(dataUrl) {
  if (!GEMINI_KEY) throw httpErr(503, 'The camera scanner is not switched on yet — the app owner needs to add the Gemini API key');
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || ''));
  if (!m) throw httpErr(400, 'Send a JPG/PNG photo');
  const b64 = m[2].replace(/\s+/g, '');
  if (b64.length < 2000) throw httpErr(400, 'The photo is empty or too small');
  if (b64.length > 4200000) throw httpErr(413, 'The photo is too large — try again (the app shrinks photos automatically)');
  const r = await geminiRun(SCAN_MODELS, cfg => ({
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: m[1], data: b64 } }, { text: SCAN_PROMPT }] }],
    generationConfig: Object.assign({ temperature: 0.1, responseMimeType: 'application/json', responseSchema: SCAN_SCHEMA, maxOutputTokens: 24000 }, cfg.think ? { thinkingConfig: { thinkingLevel: cfg.think } } : {})
  }), scanParseJson);
  return { model: r.model, boxes: r.cfg.boxes || false, questions: scanNormalize(r.value), note: scanClean(r.value.note, 300) };
}

const SOLVE_PROMPT = `You are an expert teacher for Bangladeshi school exams (SSC / HSC, NCTB textbooks): Bangla literature and grammar, English, math, physics, chemistry, biology, ICT, history, geography, religion, general knowledge.
Answer every multiple-choice question below.
- Think carefully. For literature questions recall the exact text, characters and facts of the NCTB poem / story / novel / drama. For "i, ii, iii" questions judge every statement separately, then pick the matching option. For math, calculate step by step.
- answer: 0-based index of the correct option.
- sure: false if you are not confident.
- why: one short line (in the language of the question) explaining the answer.`;
const SOLVE_SCHEMA = {
  type: 'OBJECT',
  properties: { answers: { type: 'ARRAY', items: { type: 'OBJECT', properties: { n: { type: 'INTEGER' }, answer: { type: 'INTEGER' }, sure: { type: 'BOOLEAN' }, why: { type: 'STRING' } }, required: ['n', 'answer', 'sure'] } } },
  required: ['answers']
};

async function scanSolve(list) {
  if (!GEMINI_KEY) throw httpErr(503, 'The camera scanner is not switched on yet — the app owner needs to add the Gemini API key');
  const qs = (Array.isArray(list) ? list : []).slice(0, 40).map(x => ({
    q: scanClean(x && x.q, 2000),
    options: (Array.isArray(x && x.options) ? x.options : []).slice(0, 4).map(o => scanClean(o, 500)),
    img: x && typeof x.img === 'string' && x.img.length <= 160000 ? x.img.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/]+=*)$/) : null
  }));
  let nImg = 0;
  qs.forEach(x => { if (x.img && ++nImg > 12) x.img = null; });
  if (!qs.length || qs.some(x => !x.q || x.options.filter(Boolean).length < 2)) throw httpErr(400, 'Nothing to solve');
  const txt = qs.map((x, i) => `Q${i + 1}. ${x.q}${x.img ? '  [figure for Q' + (i + 1) + ' is attached below]' : ''}\n` + x.options.map((o, j) => `  ${j}) ${o}`).join('\n')).join('\n\n');
  const figParts = [];
  qs.forEach((x, i) => { if (x.img) figParts.push({ text: 'Figure for Q' + (i + 1) + ':' }, { inline_data: { mime_type: x.img[1], data: x.img[2] } }); });
  const r = await geminiRun(SOLVE_MODELS, cfg => ({
    contents: [{ role: 'user', parts: [{ text: SOLVE_PROMPT + (figParts.length ? '\n- Some questions have a figure (attached after the list). Read the figure carefully: labels, angles, lengths, marks.' : '') + '\n\n' + txt }].concat(figParts) }],
    generationConfig: Object.assign({ temperature: 0.2, responseMimeType: 'application/json', responseSchema: SOLVE_SCHEMA, maxOutputTokens: 30000 }, cfg.think ? { thinkingConfig: { thinkingLevel: cfg.think } } : {})
  }), t => { const v = scanParseJson(t); return v && Array.isArray(v.answers) ? v : null; }, 200000);
  const answers = qs.map((x, i) => {
    const a = r.value.answers.find(y => y && +y.n === i + 1) || r.value.answers[i];
    const k = a ? parseInt(a.answer, 10) : -1;
    return k >= 0 && k < x.options.length && x.options[k] ? { answer: k, sure: a.sure !== false, why: scanClean(a.why, 300) } : { answer: -1, sure: false, why: '' };
  });
  return { model: r.model, answers };
}

async function scanRoute(req, body, method) {
  const sess = await needTeacher(req, body);
  if (method === 'GET') return { ok: true, ready: !!GEMINI_KEY, perDay: SCAN_PER_DAY };
  if (body.action === 'solve') {
    if (!Array.isArray(body.questions) || !body.questions.length) throw httpErr(400, 'Nothing to solve');
    const dk = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
    const sk = 'rl:solve:' + sess.email + ':' + dk;
    const n = await R('INCR', sk);
    if (n === 1) await R('EXPIRE', sk, 90000);
    if (n > SCAN_PER_DAY * 2) throw httpErr(429, 'Daily AI limit reached — try again tomorrow');
    return Object.assign({ ok: true }, await scanSolve(body.questions));
  }
  if (!/^data:image\/(?:jpeg|png|webp);base64,/.test(String(body.image || '').slice(0, 40)) || String(body.image).length < 2100) throw httpErr(400, 'Send a JPG/PNG photo');
  const day = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
  const rk = 'rl:scan:' + sess.email + ':' + day;
  const used = await R('INCR', rk);
  if (used === 1) await R('EXPIRE', rk, 90000);
  if (used > SCAN_PER_DAY) throw httpErr(429, 'Daily scan limit reached (' + SCAN_PER_DAY + ' photos) — try again tomorrow');
  const out = await scanImage(body.image);
  return Object.assign({ ok: true, left: Math.max(0, SCAN_PER_DAY - used) }, out);
}
/* ---------- HTTP helpers ---------- */
function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function getBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
    if (typeof req.body === 'object') return req.body;
  }
  return {};
}
const ipOf = req => String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim().slice(0, 60);
const NOT_FOUND_EXAM = 'Exam not found — it may have expired (exams are removed 24 hours after they are added)';

/* create a new exam inside the teacher's permanent room */
async function createExam(sess, body) {
  const tr = await loadTRoom(sess.room);
  if (!tr) throw httpErr(404, 'Your room was not found');
  if (activeExams(tr).length >= MAX_EXAMS) throw httpErr(409, 'Your room already has ' + MAX_EXAMS + ' exams — delete one, or wait until one is removed (24 hours after it was added)');
  let exam = null;
  if (body.exam !== undefined && body.exam !== null) {
    const v = sanitizeCustomExam(body.exam);
    if (v.err) throw httpErr(400, v.err);
    exam = v.exam;
  } else if (body.url) exam = await importFromUrl(body.url);
  const imgs = pullImages(exam);
  if (exam) exam.questions.forEach(q => { if (q.img && !imgs[q.img]) delete q.img; }); // a new exam has no stored pictures yet
  let key = normCode(body.code);
  if (key && !/^[A-Z0-9]{3,10}$/.test(key)) throw httpErr(400, 'Code must be 3-10 letters/digits');
  const now = Date.now();
  const room = { parent: tr.code, exam, examId: '', durationOverride: 0, createdAt: now, expAt: now + EXAM_TTL * 1000 };
  let made = false;
  for (let i = 0; i < 25 && !made; i++) {
    const k = key || genCode();
    if (k === tr.code) { if (key) throw httpErr(409, 'This code is already taken — try another'); continue; }
    const ok = await R('HSETNX', XK(k), 'meta', JSON.stringify(metaOf(room)));
    if (Number(ok)) { key = k; made = true; break; }
    if (key) throw httpErr(409, 'This code is already taken — try another');
  }
  if (!made) throw httpErr(500, 'Could not create exam code — try again');
  await R('EXPIRE', XK(key), EXAM_TTL);
  room.code = key;
  if (Object.keys(imgs).length) await syncImages(room, exam, imgs);
  tr.exams = activeExams(tr);
  tr.exams.push(examSummary(key, room, exam));
  await saveTRoom(tr);
  if (exam) {
    await chatPush(tr.code, { r: 'sys', k: key, m: '📢 New exam added: ' + exam.title + ' — ' + exam.questions.length + ' questions · ' + fmtMin(exam.durationSec) + ' min' });
    await pushRoom(tr.code, examPushPayload(tr, key, exam));
  }
  return { code: key, examTitle: exam ? exam.title : '', totalQ: exam ? exam.questions.length : 0, durationSec: exam ? exam.durationSec : 1800, expAt: room.expAt };
}
async function notifyExamSaved(room, hadExam) {
  const exam = getExam(room);
  if (!room.parent || !exam) return;
  await chatPush(room.parent, {
    r: 'sys', k: room.code,
    m: (hadExam ? '✏️ Exam updated: ' : '📢 New exam added: ') + exam.title + ' — ' + exam.questions.length + ' questions · ' + fmtMin(exam.durationSec) + ' min'
  });
  if (!hadExam) { const tr = await loadTRoom(room.parent); if (tr) await pushRoom(tr.code, examPushPayload(tr, room.code, exam)); }
}

/* student home: every room the student added (max 5) with exams, last message and notifications */
const MAX_SROOMS = 5;
const sRooms = acc => (Array.isArray(acc.rooms) ? acc.rooms : []).filter(r => r && /^[A-Z0-9]{3,10}$/.test(r.code)).slice(0, MAX_SROOMS);
async function homeData(acc) {
  const rooms = sRooms(acc);
  const out = [];
  if (rooms.length) {
    const cmds = [];
    for (const r of rooms) cmds.push(['GET', TR(r.code)], ['GET', 'cv:' + r.code], ['LRANGE', 'c:' + r.code, -60, -1], ['MGET', 'cx:' + r.code]);
    const rep = await P(cmds);
    const done = {};
    for (const x of acc.results || []) if (x && x.code && !done[x.code]) done[x.code] = { correct: x.correct, total: x.total, at: x.at, rank: x.rank || 0 };
    rooms.forEach((r, i) => {
      const tr = jp(rep[i * 4]);
      if (!tr) return;
      const dels = new Set(jp((rep[i * 4 + 3] || [])[0]) || []);
      const msgs = (rep[i * 4 + 2] || []).map(jp).filter(m => m && !dels.has(m.id));
      const last = [...msgs].reverse().find(m => m.r === 'ev') || null;
      out.push({
        code: tr.code, teacher: tr.name || 'Teacher', addedAt: r.at || 0,
        exams: activeExams(tr).filter(e => e.totalQ > 0).map(e => Object.assign({}, e, done[e.key] ? { mine: done[e.key] } : {})),
        chatLast: Number(rep[i * 4 + 1] || 0),
        last: last ? { n: last.n, m: String(last.m).slice(0, 90), t: last.t, r: last.r } : null,
        notes: msgs.filter(m => m.r === 'sys').slice(-10).map(m => ({ id: m.id, t: m.t, m: m.m, k: m.k || '' }))
      });
    });
  }
  return { ok: true, now: Date.now(), max: MAX_SROOMS, rooms: out, push: !!(await R('EXISTS', 'pu:' + acc.email)) };
}

/* student account → public profile */
async function liveResults(acc) {
  const rs = (acc.results || []).slice(0, 20);
  const recent = rs.filter(r => r && r.code && Date.now() - (r.at || 0) < 26 * 3600000);
  if (!recent.length) return rs;
  const keys = [...new Set(recent.map(r => r.code))];
  let flats = [];
  try { flats = await P(keys.map(k => ['HGETALL', XK(k)])); } catch (e) { return rs; }
  const rooms = {};
  keys.forEach((k, i) => { const r = roomFromFlat(k, flats[i]); if (r) rooms[k] = r; });
  return rs.map(r => {
    const room = rooms[r.code];
    if (room) for (const sid in room.attempts) {
      const at = room.attempts[sid];
      if (at.email === acc.email && at.finishedAt === r.at) return Object.assign({}, r, { rank: rankOf(room, sid) });
    }
    return r;
  });
}
const profileOf = (a, results) => ({ email: a.email, lid: lbId(a.email), name: a.name, rooms: sRooms(a).map(r => r.code), pfp: a.pid && a.pv ? pfpUrl(a.pid, a.pv) : '', results, game: gameView(ensureGame(a)) });
const pidOf = a => { if (!a.pid) a.pid = crypto.randomBytes(6).toString('hex'); return a.pid; };
async function studentByTok(tok) {
  tok = String(tok || '');
  if (!tok || tok.length > 100) return null;
  const em = await R('GET', 'ss:' + tok);
  if (!em) return null;
  const a = jp(await R('GET', 's:' + em));
  return a ? { email: em, acc: a } : null;
}
const saveStudent = a => R('SET', 's:' + a.email, JSON.stringify(a));

/* ---------- router ---------- */
module.exports = async function handler(req, res) {
  try {
    const u = new URL(req.url, 'http://localhost');
    const parts = u.pathname.split('/').filter(Boolean); // ['api', 'rooms', CODE, ...]
    const method = req.method || 'GET';
    if (parts[0] !== 'api') return json(res, 404, { ok: false, message: 'not found' });
    const body = method === 'GET' ? {} : getBody(req);

    // GET /api/init — database health
    if (method === 'GET' && parts[1] === 'init') {
      const out = { node: process.version, db: R_URL ? 'upstash-rest' : REDIS_URL ? 'redis-tcp ' + REDIS_URL.replace(/^.*@/, '').split('.')[0] + '…' : '(not connected)', teacherCode: !!TEACHER_CODE, examTtlSec: EXAM_TTL };
      try { out.ok = (await R('PING')) === 'PONG'; } catch (e) { out.ok = false; out.error = e.message; }
      return json(res, 200, out);
    }

    // POST /api/resume — the app lost its local storage: log back in from the cookie
    if (parts[1] === 'resume' && parts.length === 2) {
      const out = { ok: true };
      const st = cookieOf(req, 'er_s'), tt = cookieOf(req, 'er_t');
      if (st) {
        const s = await studentByTok(st);
        if (s) out.student = { token: st, profile: profileOf(s.acc, (s.acc.results || []).slice(0, 20)) };
        else addCookie(res, 'er_s', '', 0);
      }
      if (tt && /^[a-f0-9-]{20,}$/i.test(tt)) {
        const ts = jp(await R('GET', 'ts:' + tt));
        const t = ts && jp(await R('GET', 't:' + ts.email));
        if (t) out.teacher = { token: tt, teacher: { email: t.email, name: t.name, room: t.room, createdAt: t.createdAt } };
        else addCookie(res, 'er_t', '', 0);
      }
      return json(res, 200, out);
    }

    // GET /api/exams
    if (method === 'GET' && parts.length === 2 && parts[1] === 'exams') {
      return json(res, 200, { ok: true, exams: examList() });
    }

    // /api/scan — 📷 photo of a page → MCQs (teacher only)
    if (parts[1] === 'scan' && parts.length === 2) return json(res, 200, await scanRoute(req, body, method));

    /* ================= TEACHER ACCOUNT ================= */
    if (parts[1] === 'teacher' && parts.length === 2 && method === 'POST') {
      const action = String(body.action || '');
      const email = String(body.email || '').trim().toLowerCase();
      const pass = String(body.password || '');

      if (action === 'register') {
        if (!TEACHER_CODE) throw httpErr(403, 'Teacher sign-up is closed right now — ask the app owner');
        if (!sameSecret(String(body.teacherCode || '').trim().toUpperCase(), TEACHER_CODE.toUpperCase())) throw httpErr(403, 'Wrong teacher code — ask the app owner for the code');
        const name = cleanName(body.name);
        if (name.length < 2) throw httpErr(400, 'Enter your name (2+ characters)');
        if (!validEmail(email)) throw httpErr(400, 'Enter a valid email address');
        if (pass.length < 6) throw httpErr(400, 'Password must be at least 6 characters');
        if (await R('EXISTS', 't:' + email) > 0) throw httpErr(409, 'This email already has a teacher account — just log in');
        const now = Date.now();
        let code = '';
        for (let i = 0; i < 30 && !code; i++) {
          const c = genCode();
          if (await R('SET', TR(c), JSON.stringify({ code: c, owner: email, name, createdAt: now, exams: [] }), 'NX')) code = c;
        }
        if (!code) throw httpErr(500, 'Could not create your room — try again');
        const salt = crypto.randomBytes(16).toString('hex');
        const t = { email, name, salt, pass: scryptHash(pass, salt), room: code, createdAt: now };
        if (!(await R('SET', 't:' + email, JSON.stringify(t), 'NX'))) {
          await R('DEL', TR(code));
          throw httpErr(409, 'This email already has a teacher account — just log in');
        }
        const tok = crypto.randomUUID();
        await R('SET', 'ts:' + tok, JSON.stringify({ email, room: code }));
        await chatPush(code, { r: 'sys', m: '🏫 Room ' + code + ' is open — welcome to ' + name + '’s class!' });
        addCookie(res, 'er_t', tok);
        return json(res, 200, { ok: true, token: tok, teacher: { email, name, room: code, createdAt: now } });
      }

      if (action === 'login') {
        const t = jp(await R('GET', 't:' + email));
        if (!t) throw httpErr(401, 'No teacher account with this email — sign up first');
        if (scryptHash(pass, t.salt) !== t.pass) throw httpErr(401, 'Wrong password — try again');
        const tok = crypto.randomUUID();
        await R('SET', 'ts:' + tok, JSON.stringify({ email, room: t.room }));
        addCookie(res, 'er_t', tok);
        return json(res, 200, { ok: true, token: tok, teacher: { email, name: t.name, room: t.room, createdAt: t.createdAt } });
      }

      const sess = await needTeacher(req, body);

      if (action === 'logout') {
        await R('DEL', 'ts:' + sess.tok);
        addCookie(res, 'er_t', '', 0);
        return json(res, 200, { ok: true });
      }

      if (action === 'me') {
        const [tj, trj, cv, members] = await P([['GET', 't:' + sess.email], ['GET', TR(sess.room)], ['GET', 'cv:' + sess.room], ['SCARD', 'rm:' + sess.room]]);
        if (cookieOf(req, 'er_t') !== sess.tok) addCookie(res, 'er_t', sess.tok);
        const t = jp(tj), tr = jp(trj);
        if (!t || !tr) throw httpErr(401, 'Account not found — log in again');
        let exams = activeExams(tr);
        let flats = [];
        if (exams.length) flats = await P(exams.map(e => ['HGETALL', XK(e.key)]));
        const out = [];
        exams.forEach((e, i) => {
          const room = roomFromFlat(e.key, flats[i]);
          if (!room) return; // already removed
          out.push(Object.assign({}, e, { counts: counts(room), locked: Object.keys(room.attempts).length > 0 }));
        });
        if (out.length !== (tr.exams || []).length) { tr.exams = out.map(e => { const c = Object.assign({}, e); delete c.counts; delete c.locked; return c; }); await saveTRoom(tr); }
        return json(res, 200, {
          ok: true, now: Date.now(), maxExams: MAX_EXAMS,
          teacher: { email: t.email, name: t.name, room: t.room, createdAt: t.createdAt },
          room: { code: tr.code, exams: out, members: Number(members || 0) }, chatLast: Number(cv || 0)
        });
      }

      if (action === 'rename') {
        const name = cleanName(body.name);
        if (name.length < 2) throw httpErr(400, 'Enter your name (2+ characters)');
        const [tj, trj] = await P([['GET', 't:' + sess.email], ['GET', TR(sess.room)]]);
        const t = jp(tj), tr = jp(trj);
        if (!t) throw httpErr(401, 'Account not found — log in again');
        t.name = name;
        const cmds = [['SET', 't:' + sess.email, JSON.stringify(t)]];
        if (tr) { tr.name = name; cmds.push(['SET', TR(tr.code), JSON.stringify(tr)]); }
        await P(cmds);
        return json(res, 200, { ok: true, name });
      }

      if (action === 'examFull') {
        const room = await loadRoom(normCode(body.key));
        if (!room) throw httpErr(404, NOT_FOUND_EXAM);
        ownExam(sess, room);
        const exam = getExam(room);
        return json(res, 200, { ok: true, exam, locked: Object.keys(room.attempts).length > 0, expAt: room.expAt });
      }

      throw httpErr(404, 'Unknown teacher action');
    }

    /* ================= ROOM CHAT ================= */
    if (parts[1] === 'chat' && parts.length === 2) {
      const code = normCode(method === 'GET' ? u.searchParams.get('code') : body.code);
      if (!/^[A-Z0-9]{3,10}$/.test(code)) throw httpErr(400, 'Room code missing');

      if (method === 'GET') {
        const after = Math.max(0, Number(u.searchParams.get('after')) || 0);
        const [cv, cx] = await R('MGET', 'cv:' + code, 'cx:' + code);
        const last = Number(cv || 0);
        if (after && last <= after) return json(res, 200, { ok: true, msgs: [], last });
        const [arr, board] = await Promise.all([R('LRANGE', 'c:' + code, -80, -1), lbLoad(code)]);
        // read-only board: only progress events + exam notices (old chat messages are hidden)
        const msgs = (arr || []).map(jp).filter(m => m && (m.r === 'sys' || m.r === 'ev') && (!after || m.id > after - 1000000));
        return json(res, 200, Object.assign({ ok: true, msgs, last, dels: jp(cx) || [] }, lbView(board)));
      }

      if (method === 'POST') {
        const sess = await teacherSess(req, body);
        const isT = !!(sess && sess.room === code);
        // teacher removes a message
        if (body.del !== undefined) {
          if (!isT) throw httpErr(403, 'Only the teacher can remove messages');
          const id = Number(body.del);
          const arr = await R('LRANGE', 'c:' + code, 0, -1);
          const hit = (arr || []).find(s => { const m = jp(s); return m && m.id === id; });
          if (!hit) throw httpErr(404, 'Message not found');
          const [, cx] = await P([['LREM', 'c:' + code, 1, hit], ['GET', 'cx:' + code]]);
          const dels = (jp(cx) || []).concat([id]).slice(-100);
          await P([['SET', 'cx:' + code, JSON.stringify(dels)], ['SET', 'cv:' + code, newMsgId()]]);
          return json(res, 200, { ok: true });
        }
        throw httpErr(403, 'This board is read-only — it shows class progress, nobody can post messages');
        const text = String(body.text || '').replace(/\r/g, '').trim().slice(0, 500);
        if (!text) throw httpErr(400, 'Write a message first');
        const rl = 'rl:' + code + ':' + (isT ? 't' : (ipOf(req) + ':' + cleanName(body.name, 30)));
        const [trj, okRl] = await P([['GET', TR(code)], ['SET', rl, '1', 'NX', 'PX', '900']]);
        const tr = jp(trj);
        if (!tr) throw httpErr(404, 'Room not found — check the code');
        if (!okRl) throw httpErr(429, 'Slow down a little 🙂');
        let name;
        if (isT) name = tr.name || 'Sir';
        else {
          name = cleanName(body.name, 30);
          if (name.length < 2) throw httpErr(400, 'Enter your name first');
        }
        const msg = await chatPush(code, { r: isT ? 't' : 's', n: name, m: text });
        return json(res, 200, { ok: true, msg });
      }
    }

    /* ================= EXAMS ================= */

    // POST /api/rooms — teacher adds an exam to the permanent room ({exam} | {url} | {} empty)
    if (method === 'POST' && parts.length === 2 && parts[1] === 'rooms') {
      const sess = await needTeacher(req, body);
      const out = await createExam(sess, body);
      return json(res, 200, Object.assign({ ok: true }, out));
    }

    // GET /api/rooms/:code — public room view (students)
    if (method === 'GET' && parts.length === 3 && parts[1] === 'rooms') {
      const code = normCode(parts[2]);
      if (!/^[A-Z0-9]{3,10}$/.test(code)) throw httpErr(404, 'Room not found — check the code');
      const [trj, cv] = await P([['GET', TR(code)], ['GET', 'cv:' + code]]);
      const tr = jp(trj);
      if (!tr) {
        const meta = jp(await R('HGET', XK(code), 'meta'));
        if (meta && meta.parent) return json(res, 200, { ok: true, examKey: code, parent: meta.parent });
        throw httpErr(404, 'Room not found — check the code');
      }
      return json(res, 200, {
        ok: true, now: Date.now(),
        room: { code: tr.code, teacher: tr.name || 'Teacher', exams: activeExams(tr).filter(e => e.totalQ > 0) },
        chatLast: Number(cv || 0)
      });
    }

    // GET /api/fig?k=KEY&h=REF (also /api/fig/:key/:ref, /api/rooms/:key/img/:ref) — question picture (content-addressed → cache forever)
    const figQ = method === 'GET' && parts.length === 2 && parts[1] === 'fig';
    if (method === 'GET' && (figQ || (parts.length === 4 && parts[1] === 'fig') || (parts.length === 5 && parts[1] === 'rooms' && parts[3] === 'img'))) {
      const key = normCode(figQ ? u.searchParams.get('k') : parts[2]), h = String((figQ ? u.searchParams.get('h') : parts[parts.length - 1]) || '').replace(/\.\w+$/, '');
      const d = /^[A-Z0-9]{3,10}$/.test(key) && /^[a-f0-9]{16}$/.test(h) ? await R('HGET', XI(key), 'i:' + h) : null;
      const m = typeof d === 'string' ? d.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/) : null;
      if (!m) { res.statusCode = 404; res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60'); return res.end(); }
      res.statusCode = 200;
      res.setHeader('Content-Type', m[1]);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, immutable');
      return res.end(Buffer.from(m[2], 'base64'));
    }

    // DELETE /api/rooms/:key — teacher removes one exam
    if (method === 'DELETE' && parts.length === 3 && parts[1] === 'rooms') {
      const sess = await needTeacher(req, body);
      const key = normCode(parts[2]);
      const room = await loadRoom(key);
      if (!room) {
        const tr = await loadTRoom(sess.room);
        if (tr && (tr.exams || []).some(e => e.key === key)) { tr.exams = tr.exams.filter(e => e.key !== key); await saveTRoom(tr); return json(res, 200, { ok: true }); }
        throw httpErr(404, NOT_FOUND_EXAM);
      }
      ownExam(sess, room);
      await R('DEL', XK(key), XI(key));
      const tr = await loadTRoom(sess.room);
      if (tr) { tr.exams = (tr.exams || []).filter(e => e.key !== key); await saveTRoom(tr); }
      const exam = getExam(room);
      if (exam) await chatPush(sess.room, { r: 'sys', m: '🗑️ Exam removed: ' + exam.title });
      return json(res, 200, { ok: true });
    }

    // GET /api/rooms/:key/panel
    if (method === 'GET' && parts.length === 4 && parts[3] === 'panel') {
      const room = await loadRoom(normCode(parts[2]));
      if (!room) throw httpErr(404, NOT_FOUND_EXAM);
      return json(res, 200, Object.assign({ ok: true }, panel(room, getExam(room))));
    }

    // POST /api/rooms/:key/exam — teacher saves questions / changes time / clears
    if (method === 'POST' && parts.length === 4 && parts[3] === 'exam') {
      const sess = await needTeacher(req, body);
      const room = await loadRoom(normCode(parts[2]));
      if (!room) throw httpErr(404, NOT_FOUND_EXAM);
      ownExam(sess, room);
      const started = Object.keys(room.attempts).length > 0;
      const hadExam = !!getExam(room);

      if (body.durationSec !== undefined && body.exam === undefined && !body.clear) {
        if (started) throw httpErr(409, 'Students already started — exam time cannot be changed now');
        room.durationOverride = clampDur(body.durationSec);
        await putMeta(room);
        await syncSummary(room);
        return json(res, 200, { ok: true, durationSec: room.durationOverride });
      }
      if (body.exam !== undefined && body.exam !== null) {
        const v = sanitizeCustomExam(body.exam);
        if (v.err) throw httpErr(400, v.err);
        if (started) throw httpErr(409, 'Students already started — exam cannot be changed now');
        const imgs = pullImages(v.exam);
        await syncImages(room, v.exam, imgs);
        room.exam = v.exam;
        room.durationOverride = 0;
        await putMeta(room);
        await syncSummary(room);
        await notifyExamSaved(room, hadExam);
        return json(res, 200, { ok: true, examTitle: v.exam.title, totalQ: v.exam.questions.length, durationSec: v.exam.durationSec });
      }
      if (body.clear) {
        if (started) throw httpErr(409, 'Students already started — exam cannot be changed now');
        room.exam = null; room.durationOverride = 0; room.examId = '';
        await putMeta(room);
        await R('DEL', XI(room.code));
        await syncSummary(room);
        return json(res, 200, { ok: true, cleared: true });
      }
      throw httpErr(400, 'Nothing to save');
    }

    // POST /api/rooms/:key/import — replace this exam's questions from a link
    if (method === 'POST' && parts.length === 4 && parts[3] === 'import') {
      const sess = await needTeacher(req, body);
      const exam = await importFromUrl(body.url);
      const room = await loadRoom(normCode(parts[2]));
      if (!room) throw httpErr(404, NOT_FOUND_EXAM);
      ownExam(sess, room);
      if (Object.keys(room.attempts).length > 0) throw httpErr(409, 'Students already started — exam cannot be changed now');
      const hadExam = !!getExam(room);
      room.exam = exam; room.durationOverride = 0;
      await putMeta(room);
      await syncSummary(room);
      await notifyExamSaved(room, hadExam);
      return json(res, 200, { ok: true, examTitle: exam.title, totalQ: exam.questions.length, durationSec: exam.durationSec });
    }

    // POST /api/rooms/:key/join
    if (method === 'POST' && parts.length === 4 && parts[3] === 'join') {
      const code = normCode(parts[2]);
      const name = cleanName(body.name);
      if (name.length < 2) throw httpErr(400, 'Name must be at least 2 characters');
      const meta = /^[A-Z0-9]{3,10}$/.test(code) ? jp(await R('HGET', XK(code), 'meta')) : null;
      if (!meta) throw httpErr(404, NOT_FOUND_EXAM);
      const st = body.sessionId ? await studentByTok(body.sessionId) : null;
      if (st) {
        // one attempt per account: come back to the same seat (also after reinstalling the app)
        const flat = await R('HGETALL', XK(code));
        for (let i = 0; i + 1 < (flat || []).length; i += 2) {
          if (!String(flat[i]).startsWith('p:')) continue;
          const pl = jp(flat[i + 1]);
          if (pl && pl.email === st.email) return json(res, 200, { ok: true, studentId: flat[i].slice(2), name: (pl.a && pl.a.name) || pl.name, room: meta.parent || '', again: true });
        }
      }
      const sid = crypto.randomUUID();
      const p = { name, joinedAt: Date.now(), email: st ? st.email : '', pid: st ? (st.acc.pid || '') : '', pv: st ? (st.acc.pv || 0) : 0, a: null };
      await putField(code, 'p:' + sid, p);
      return json(res, 200, { ok: true, studentId: sid, name, room: meta.parent || '' });
    }

    // POST /api/rooms/:key/start
    if (method === 'POST' && parts.length === 4 && parts[3] === 'start') {
      const code = normCode(parts[2]);
      const sid = String(body.studentId || '');
      const room = await loadRoom(code);
      if (!room) throw httpErr(404, NOT_FOUND_EXAM);
      const student = room.students[sid];
      if (!student) throw httpErr(401, 'Session not found — please join again');
      const exam = getExam(room);
      if (!exam) throw httpErr(409, 'No questions in this exam yet — the teacher must add them first');
      const DUR = exam.durationSec || 1800;
      let a = room.attempts[sid];
      if (a && a.status === 'running' && Date.now() > a.endAt + 500) { finalize(room, sid, 'auto', exam); await putPlayer(room, sid); }
      if (a && a.status !== 'running') return json(res, 200, { ok: true, finished: true, result: Object.assign(resultPayload(a, exam), { rank: rankOf(room, sid), room: room.parent || '' }) });
      if (!a) {
        const now = Date.now();
        a = { name: student.name, startedAt: now, endAt: now + DUR * 1000, answers: {}, status: 'running', correct: 0, wrong: 0, timeTaken: 0, finishedAt: null };
        if (student.email) { a.email = student.email; a.pid = student.pid || ''; a.pv = student.pv || 0; }
        room.attempts[sid] = a;
        await putPlayer(room, sid);
      }
      return json(res, 200, {
        ok: true, finished: false, now: Date.now(), name: a.name, startedAt: a.startedAt, endAt: a.endAt,
        durationSec: DUR, questions: sanitizeQuestions(exam), title: exam.title, room: room.parent || ''
      });
    }

    // POST /api/rooms/:key/save — autosave answers
    if (method === 'POST' && parts.length === 4 && parts[3] === 'save') {
      const code = normCode(parts[2]);
      const sid = String(body.studentId || '');
      const room = await loadRoomOne(code, sid);
      const a = room && room.attempts[sid];
      if (!a || a.status !== 'running') throw httpErr(409, 'Exam already submitted');
      const exam = getExam(room);
      if (Date.now() > a.endAt + 2000) { finalize(room, sid, 'auto', exam); await putPlayer(room, sid); throw httpErr(409, 'Time is up'); }
      a.answers = sanitizeAnswers(body, exam);
      await putPlayer(room, sid);
      return json(res, 200, { ok: true });
    }

    // POST /api/rooms/:key/submit
    if (method === 'POST' && parts.length === 4 && parts[3] === 'submit') {
      const code = normCode(parts[2]);
      const sid = String(body.studentId || '');
      const nm = body.name !== undefined ? cleanName(body.name) : null;
      const lockKey = 'lk:' + code + ':' + sid.slice(0, 40);
      let room = await loadRoom(code);
      if (!room || !room.attempts[sid]) throw httpErr(401, 'Session not found');
      let exam = getExam(room);
      if (room.attempts[sid].status !== 'running') {
        const a0 = room.attempts[sid];
        return json(res, 200, { ok: true, result: Object.assign(resultPayload(a0, exam), { rank: rankOf(room, sid), room: room.parent || '' }) });
      }
      if (!(await R('SET', lockKey, '1', 'NX', 'EX', '15'))) {
        // a parallel submit is finishing — wait for it, then return its result
        for (let i = 0; i < 12; i++) {
          await new Promise(r => setTimeout(r, 400));
          room = await loadRoom(code);
          if (room && room.attempts[sid] && room.attempts[sid].status !== 'running') break;
        }
        const a1 = room && room.attempts[sid];
        if (!a1 || a1.status === 'running') throw httpErr(409, 'Submitting… try again in a moment');
        return json(res, 200, { ok: true, result: Object.assign(resultPayload(a1, getExam(room)), { rank: rankOf(room, sid), room: room.parent || '' }) });
      }
      try {
        const a = room.attempts[sid];
        if (nm && nm.length >= 2) { a.name = nm; if (room.students[sid]) room.students[sid].name = nm; }
        a.answers = sanitizeAnswers(body, exam);
        const late = Date.now() > a.endAt + 10 * 1000;
        finalize(room, sid, late ? 'auto' : 'submitted', exam);
        const rank = rankOf(room, sid);
        let game = null;
        const st = body.sessionId ? await studentByTok(body.sessionId) : null;
        if (st) {
          const acc = st.acc;
          a.email = st.email;
          a.pid = acc.pid || ''; a.pv = acc.pid ? (acc.pv || 0) : 0;
          acc.results = acc.results || [];
          if (!acc.results.some(r => r.at === a.finishedAt)) {
            game = gameOnSubmit(acc, a, exam, code, rank);
            acc.results.unshift({ code, title: (exam && exam.title) || 'Exam', correct: a.correct, total: (exam && exam.questions.length) || 0, at: a.finishedAt || Date.now(), rank });
            acc.results = acc.results.slice(0, 20);
          }
          a.lvl = lvlFromXp(totalXp(ensureGame(acc)));
          await saveStudent(acc);
          if (game && !game.repeat) await feedProgress(acc, { earned: game.earned, lvBefore: lvlFromXp(game.before), newAch: game.newAch, title: exam && exam.title, examRoom: room.parent || '' });
        }
        await putPlayer(room, sid);
        return json(res, 200, { ok: true, result: Object.assign(resultPayload(a, exam), { rank, room: room.parent || '' }, game ? { game } : {}) });
      } finally { R('DEL', lockKey).catch(() => {}); }
    }

    // GET /api/rooms/:key/result?studentId=
    if (method === 'GET' && parts.length === 4 && parts[3] === 'result') {
      const code = normCode(parts[2]);
      const sid = u.searchParams.get('studentId') || '';
      const room = await loadRoom(code);
      if (!room) throw httpErr(404, NOT_FOUND_EXAM);
      const exam = getExam(room);
      const a = room.attempts[sid];
      if (!a) throw httpErr(404, 'Result not found');
      if (a.status === 'running' && Date.now() > a.endAt + 500) { finalize(room, sid, 'auto', exam); await putPlayer(room, sid); }
      if (a.status === 'running') return json(res, 200, { ok: true, running: true });
      return json(res, 200, { ok: true, running: false, result: Object.assign(resultPayload(a, exam), { rank: rankOf(room, sid), room: room.parent || '' }) });
    }

    /* ================= STUDENT ACCOUNTS ================= */
    if (parts[1] === 'students') {
      // GET /api/students/pfp?e=email — profile photo as a cacheable image
      if (method === 'GET' && parts[2] === 'pfp') {
        const pid = String(u.searchParams.get('id') || '');
        const d = /^[a-f0-9]{8,32}$/.test(pid) ? await R('GET', 'pf:' + pid) : null;
        const m = typeof d === 'string' ? d.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/) : null;
        const ver = u.searchParams.get('v');
        if (!m) { res.statusCode = 404; res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300'); return res.end(); }
        const buf = Buffer.from(m[2], 'base64');
        res.statusCode = 200;
        res.setHeader('Content-Type', m[1]);
        res.setHeader('Cache-Control', ver ? 'public, max-age=604800, s-maxage=604800, immutable' : 'public, max-age=600, s-maxage=600');
        return res.end(buf);
      }
      if (method === 'GET' && parts[2] === 'vapid') return json(res, 200, { ok: true, key: (await vapidKeys()).pub });
      if (method !== 'POST') throw httpErr(404, 'Unknown student route');
      await ensureMigrated();
      const tok = String(body.token || '');
      const email = String(body.email || '').trim().toLowerCase();
      const pass = String(body.password || '');
      const nm2 = cleanName(body.name);

      if (parts[2] === 'register') {
        if (!validEmail(email)) throw httpErr(400, 'Enter a valid email address');
        if (pass.length < 6) throw httpErr(400, 'Password must be at least 6 characters');
        if (nm2.length < 2) throw httpErr(400, 'Enter your name (2+ characters)');
        const salt = crypto.randomBytes(16).toString('hex');
        const a = { email, name: nm2, salt, pass: shaPass(pass, salt), pid: crypto.randomBytes(6).toString('hex'), pv: 0, results: [], createdAt: Date.now(), game: newGame() };
        if (!(await R('SET', 's:' + email, JSON.stringify(a), 'NX'))) throw httpErr(409, 'This email already has an account — just log in');
        const t = crypto.randomUUID();
        await R('SET', 'ss:' + t, email);
        addCookie(res, 'er_s', t);
        return json(res, 200, { ok: true, token: t, profile: profileOf(a, []) });
      }

      if (parts[2] === 'login') {
        const a = validEmail(email) ? jp(await R('GET', 's:' + email)) : null;
        if (!a) throw httpErr(401, 'No account with this email — create one first');
        if (shaPass(pass, a.salt) !== a.pass) throw httpErr(401, 'Wrong password — try again');
        const t = crypto.randomUUID();
        const lr = await liveResults(a);
        const g = ensureGame(a);
        unlockRanks(g, lr, Date.now(), null); unlockCounters(g, Date.now(), null);
        await P([['SET', 'ss:' + t, email], ['SET', 's:' + email, JSON.stringify(a)]]);
        addCookie(res, 'er_s', t);
        return json(res, 200, { ok: true, token: t, profile: profileOf(a, lr) });
      }

      if (parts[2] === 'logout') {
        if (tok) {
          const em = await R('GET', 'ss:' + tok);
          const cmds = [['DEL', 'ss:' + tok]];
          // this device stops getting notifications after logout
          if (em && body.endpoint) {
            const subs = (jp(await R('GET', 'pu:' + em)) || []).filter(s => s.endpoint !== String(body.endpoint));
            cmds.push(subs.length ? ['SET', 'pu:' + em, JSON.stringify(subs)] : ['DEL', 'pu:' + em]);
          }
          await P(cmds);
        }
        addCookie(res, 'er_s', '', 0);
        return json(res, 200, { ok: true });
      }

      const st = await studentByTok(tok);
      if (!st) throw httpErr(401, 'Session expired — log in again');
      const acc = st.acc;
      if (cookieOf(req, 'er_s') !== tok) addCookie(res, 'er_s', tok);

      // POST /api/students/home — rooms + exams + notifications
      if (parts[2] === 'home') return json(res, 200, await homeData(acc));

      // POST /api/students/join {code} — add a teacher's room (max 5)
      if (parts[2] === 'join') {
        let code = normCode(body.code);
        if (!/^[A-Z0-9]{3,10}$/.test(code)) throw httpErr(400, 'Enter a valid room code');
        let tr = await loadTRoom(code);
        if (!tr) {
          const meta = jp(await R('HGET', XK(code), 'meta'));
          if (meta && meta.parent) { code = meta.parent; tr = await loadTRoom(code); }
        }
        if (!tr) throw httpErr(404, 'Room not found — check the code');
        const rooms = sRooms(acc);
        if (!rooms.some(r => r.code === code)) {
          if (rooms.length >= MAX_SROOMS) throw httpErr(409, 'You can join up to ' + MAX_SROOMS + ' rooms — leave one first');
          rooms.push({ code, at: Date.now() });
          acc.rooms = rooms;
          const me = lbEntry(acc);
          await P([['SET', 's:' + acc.email, JSON.stringify(acc)], ['SADD', 'rm:' + code, acc.email], ['HSET', LB(code), acc.email, JSON.stringify(me)]]);
          await chatPush(code, { r: 'ev', e: 'join', i: me.i, n: me.n, p: me.p, lv: me.lv, xp: me.xp, m: '👋 ' + me.n + ' joined the room' });
        }
        return json(res, 200, Object.assign(await homeData(acc), { joined: code, teacher: tr.name || 'Teacher' }));
      }

      // POST /api/students/leave {code}
      if (parts[2] === 'leave') {
        const code = normCode(body.code);
        acc.rooms = sRooms(acc).filter(r => r.code !== code);
        await P([['SET', 's:' + acc.email, JSON.stringify(acc)], ['SREM', 'rm:' + code, acc.email], ['HDEL', LB(code), acc.email], ['SET', 'cv:' + code, newMsgId()]]);
        return json(res, 200, await homeData(acc));
      }

      // POST /api/students/push {sub} | {off: endpoint} — phone notifications for this device
      if (parts[2] === 'push') {
        let subs = jp(await R('GET', 'pu:' + acc.email)) || [];
        if (body.off) subs = subs.filter(s => s.endpoint !== String(body.off));
        else {
          const sub = body.sub && { endpoint: String(body.sub.endpoint || ''), keys: { p256dh: String((body.sub.keys || {}).p256dh || ''), auth: String((body.sub.keys || {}).auth || '') } };
          if (!validSub(sub)) throw httpErr(400, 'This browser sent an invalid notification subscription');
          subs = subs.filter(s => s.endpoint !== sub.endpoint).concat([sub]).slice(-6);
        }
        await R(subs.length ? 'SET' : 'DEL', 'pu:' + acc.email, ...(subs.length ? [JSON.stringify(subs)] : []));
        let sent = 0;
        if (body.test && !body.off) sent = +((st => st >= 200 && st < 300)(await sendPush(subs[subs.length - 1], { title: '🔔 Notifications are on', body: 'You will get a message here as soon as your teacher adds an exam.', url: '/#/student', tag: 'welcome' }, await vapidKeys())));
        return json(res, 200, { ok: true, devices: subs.length, sent });
      }

      if (parts[2] === 'me') {
        const lr = await liveResults(acc);
        const fresh = !acc.game;
        const g = ensureGame(acc);
        const got = [];
        unlockRanks(g, lr, Date.now(), got);
        unlockCounters(g, Date.now(), got);
        if (got.length || fresh) { try { await saveStudent(acc); } catch (e) { /* recomputed next time */ } }
        if (got.length) await feedProgress(acc, { newAch: got });
        return json(res, 200, { ok: true, profile: profileOf(acc, lr) });
      }

      if (parts[2] === 'update') {
        const newPfp = String(body.pfp || '');
        if (newPfp && (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(newPfp) || newPfp.length > 80000)) throw httpErr(400, 'Photo too large — pick a smaller image');
        if (nm2 && nm2.length >= 2) acc.name = nm2;
        if (newPfp) { await R('SET', 'pf:' + pidOf(acc), newPfp); acc.pv = Date.now(); delete acc.pfp; }
        await saveStudent(acc);
        await feedRefresh(acc);
        return json(res, 200, { ok: true, profile: profileOf(acc, await liveResults(acc)) });
      }

      throw httpErr(404, 'Unknown student route');
    }

    return json(res, 404, { ok: false, message: 'Not found' });
  } catch (e) {
    if (e && e.http) return json(res, e.http, Object.assign({ ok: false, message: e.message }, e.extra || {}));
    console.error('HANDLER_ERROR:', e && e.stack || e);
    const msg = String(e && e.message || e);
    if (/db not configured/.test(msg)) return json(res, 503, { ok: false, message: 'Database is not connected yet — please try again soon', dev: msg });
    if (/OOM|max.*size|limit exceeded|daily request limit|max requests/i.test(msg)) return json(res, 507, { ok: false, message: 'Storage limit reached — please tell the app owner', dev: msg });
    json(res, 500, { ok: false, message: 'Server error', dev: msg });
  }
};
