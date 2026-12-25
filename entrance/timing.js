// Keep narration and subtitles in sync. With no recording, walk lasts 31 seconds.
// Adjust the fractions below after recording if the spoken pacing differs.
export const narrationURL=new URL('../assets/audio/plaza-arrival.mp3',import.meta.url).href;
export const subtitleCues=[
 [0,.15,'Welcome to Poker Universe.'],
 [.15,.34,'Step into familiar tables, where the classics you know await.'],
 [.34,.56,'Discover original worlds by jDeaMouse, built from the same familiar deck.'],
 [.56,.76,'Every card is a choice. Every player brings a different way to play.'],
 [.76,1,'Take your seat. Explore, meet, and challenge yourself. Strategy, not gambling.']
];
export const silentDuration=31;
