// What's new: short notes that each player sees once, the first time they sign in after an update.
// Add the newest entry at the TOP. `at` is when the update went live: a player whose account is newer than
// an entry never sees it, and after reading the window nobody sees the same entry again (acc.newsSeen).
// `open: 'people'` adds a button that opens the colony's People tab.
module.exports = [
  { // Star Colonies at night. `at`: put the real time here before it goes live
    id: 'nightciv47-1', at: Date.parse('2027-01-02T12:00:00Z'), icon: '🌌', title: 'Star Colonies turns dark at night too',
    points: [
      'On a computer, Star Colonies now has the same night look as the chat, from 9 PM to 10 AM Eastern, with a night sky over your colony.',
      'To keep it light or dark all day: Preferences > General > Light or dark. It counts for the chat and the game.',
    ],
  },
  { // stage 47
    id: 'night47-1', at: Date.parse('2027-01-02T08:02:00Z'), icon: '🌙', title: 'Night mode, and one Buddy List',
    points: [
      'On a computer, the chat turns dark from 9 PM to 10 AM Eastern, with a moon over the beach. To keep it light or dark all day: Preferences > General > Light or dark.',
      'The people in the room now stand at the top of the Buddy List. A pink heart marks your friends.',
      'Buddies, Family and Co-Workers are gone: your friends are your buddies. People you saved there and who are not your friends are under Everyone Online or Offline.',
      'You now hear the sign-on and sign-off sounds for your friends too.',
    ],
  },
  { // DMs in the main chat on computers, and by touch on phones
    id: 'dmmain46-1', at: Date.parse('2027-01-02T07:15:00Z'), icon: '✉️', title: 'DMs open in the main chat, and reacting works on phones',
    points: [
      'On a computer, a DM or group now opens in the middle, where the room chat is. The button with the room’s name at the top, or a click on the room, takes you back.',
      'A new DM no longer pops open over what you are reading. You hear it, see a number next to your friend, and get a note you can click.',
      'What you were typing is kept when you switch between chats.',
      'On a phone, tap a message to react or reply. For a picture, voice message or file, hold it.',
      'Files with long names look right on phones, with Save beside them.',
    ],
  },
  { // stage 46
    id: 'phone46-1', at: Date.parse('2027-01-02T04:39:00Z'), icon: '📱', title: 'A simpler AeroChat on phones',
    points: [
      'All your rooms, groups and friends are in one list, the newest on top, with the last message and how many are new.',
      'In a chat, + sends photos, files, emoji and polls. Tap the microphone, or hold it and talk. Tap the chat’s name for search, pins, members and the rest.',
      'Play has your pet and Star Colonies. Me has your picture, notifications, text size and settings.',
      'Dark mode is on. Like it light? Switch it off under Me. Computers stay as they were.',
    ],
  },
  { // stage 45
    id: 'daily45-1', at: Date.parse('2027-01-02T03:36:00Z'), icon: '💬', title: 'Group calls, voice messages, videos, and messages that arrive',
    points: [
      'Groups have a call button: it rings for everybody, up to ten people fit, with cameras. You can set how loud each person is, deafen, or use push to talk.',
      'The 🎤 button records a voice message. Videos play right in the chat, and files work in rooms too. Photos now stay for a year.',
      'Room messages reach your phone. Too much? Open the room’s menu and choose "not on my phone".',
      'You see when a DM was read (switch it off in Preferences, under Privacy), and a line shows where the new messages begin.',
      'Rooms keep their messages, and only invited people can open a private room.',
      'Want it calmer? Preferences, General, Simple view.',
    ],
  },
  { // Bubble Pocket stands in for My Pet
    id: 'pocket-2', at: Date.parse('2026-12-29T05:53:00Z'), icon: '🐣', title: 'Bubble Pocket is your pet’s new home',
    points: [
      'The My Pet buttons now take you to Bubble Pocket, the little retro screen with your pet on it. Click your pet there to pat it.',
      'Adventures, the sticker book, choosing foods and toys, the other games and your other pets are behind its More button.',
      'Bubble Pocket is on phones and tablets now too, under Rooms & Pet.',
      'Like the old way better? Turn Bubble Pocket off in Preferences, under General.',
    ],
  },
  { // stage 44
    id: 'crew44-1', at: Date.parse('2026-12-28T04:49:00Z'), icon: '🤝', title: 'Crew goals, and calls that come back',
    points: [
      'Star Colonies has a crew goal on the Hub’s Today page: something small that two or three people can finish together in two days. Everybody who helps gets Bubbles and supplies.',
      'New captains get a short first-day path there, one step at a time, with a reward at the end.',
      'On days when somebody played, the Lobby gets one line in the evening about what happened in the galaxy.',
      'Older messages are kept now, in rooms and in DMs, and Search finds them.',
      'If your connection drops during a call, AeroChat now tries for 30 seconds to bring the call back.',
    ],
  },
  { // from ChrisChat, on the page since 517c555 (public/pcextras.js)
    id: 'pocket-1', at: Date.parse('2026-12-23T05:29:00Z'), icon: '🎵', title: 'Bubble Pocket and a media player on your computer',
    points: [
      'Bubble Pocket shows your pet on a little retro screen in the pet corner. Feeding, playing, medicine and cleaning there count for your real pet.',
      'The media player runs along the bottom of the chat: play, pause, skip, shuffle and volume, with 16 songs.',
      'Both are on when you use AeroChat on a computer, with nothing to install. Phones stay as they are.',
      'Don’t want one? Turn it off in Preferences, under General.',
    ],
  },
  {
    id: 'view-1', at: Date.parse('2026-12-23T02:30:00Z'), icon: '💖', title: 'Bargain buys, better cheers, raid alerts and a phone colony view',
    points: ['Bargain buys: three bundles a day on the Hub’s Today page, 25 to 35% cheaper than the Market. The biggest one saves the most.', 'Cheer for a friend’s colony and it makes 10% more for 24 hours. A 💖 on the colony and the Star Map shows it. Cheers no longer give resources.', 'Your phone gets a notification when a raid is on its way. Turn notifications on in Settings, under Sounds.', 'Phones have a Colony button: a calm picture of your colony. Tap a building to open its page.'],
  },
  {
    id: 'ceorecall-1', at: Date.parse('2026-12-23T01:38:00Z'), icon: '💼', title: 'CEO offers on the Exchange, and Recall',
    points: ['An offer from a CEO now shows on the Exchange under the business it is for. You can accept or decline it right there.', 'Your CEO can also offer unsold shares of your business for any resource or Money. You no longer have to buy them first.', 'Owners can send their CEO from there too, and press Recall to take an offer back before it is accepted.'],
  },
  {
    id: 'reseed-1', at: Date.parse('2026-12-23T01:34:00Z'), icon: '🔁', title: 'Pick what the Auto-Replanter plants',
    points: ['On the Farm page you can now choose any crop you have unlocked for the Auto-Replanter. It starts with each plot’s next harvest.'],
  },
  { // voice calls in DMs.
    id: 'dmcall-1', at: Date.parse('2026-12-23T01:22:00Z'), icon: '📞', title: 'Voice and video calls in your DMs, and no more TCs',
    points: [
      'Every DM with a friend now has a video call and a voice call button at the top right.',
      'On phones a call fills the screen. Tap “Chat” to make it a small bar and keep texting while you talk.',
      'Calls are kept in your DMs, with a button to call back when you missed one.',
      'With phone notifications on, your phone tells you when a friend calls while the app is closed.',
      'TCs are gone. Clicking a friend opens your DMs, and clicking anybody else opens their profile, where you can add them as a friend.',
      'TCs that were still waiting for you are now in your DMs.',
    ],
  },
  { // files: 1 GB a day each, 24 hours
    id: 'files24-1', at: Date.parse('2026-12-22T18:41:00Z'), icon: '📎', title: 'Files and pictures last 24 hours',
    points: [
      'Files and pictures you send are now removed from the server 24 hours later, so save the ones you want to keep.',
      'Everything sent before this update has been removed.',
      'Each person can send up to 1 GB in 24 hours.',
    ],
  },
  { // Block 3, stage 37.
    id: 'shares37-1', at: Date.parse('2026-12-22T18:41:00Z'), icon: '🎩', title: 'Every business now has 100 shares',
    points: [
      'Every player’s business has exactly 100 shares, and each one pays its holder 80 Money a day at level 1. That now includes the owner, on top of the usual takings.',
      'Shares you already had became whole new shares. Anything that didn’t fit was paid back to you at the price of that moment.',
      'When other players buy shares, the price rises slowly over 1, 3 or 7 days, depending on how many were bought that day.',
      'Upgrading a business makes every share pay more and lifts the share price by 10%.',
      'Owners can always buy shares back at 2.5 times the price, and the player who held them gets that Money.',
      'A CEO can now also offer some of the owner’s own shares for any resource or Money.',
    ],
  },
  { // Block 3.
    id: 'phonemap-b3', at: Date.parse('2026-12-22T18:41:00Z'), icon: '🗺', title: 'Star Map and Mining on your phone',
    points: [
      'Star Colonies on phones now has the Star Map: drag to move, pinch to zoom and tap a planet to explore it, visit it or send ships.',
      'The new Mining menu lets you choose what each mine digs and upgrade your mines.',
      'When you type an amount, like in the Market, it now stays in view above the keyboard.',
    ],
  },
  { // Block 2, logistics on phones.
    id: 'phonelogi-b2', at: Date.parse('2026-12-22T06:15:29.202Z'), icon: '📦', title: 'Logistics on your phone',
    points: [
      'Star Colonies on phones has a new Logistics menu: what each resource makes per hour, what is stored, and your running contracts.',
    ],
  },
  { // Block 2, stage 2.
    id: 'phonebuild-b2s2', at: Date.parse('2026-12-22T05:14:09.376Z'), icon: '🔨', title: 'Build and research from your phone',
    points: [
      'Star Colonies on phones has three new menus: Build (construct and upgrade), Farm (plant, harvest, upgrades) and Research.',
    ],
  },
  { // Block 2, stage 1.
    id: 'max-b2s1', at: Date.parse('2026-12-22T05:14:09.376Z'), icon: '📈', title: 'Buy max and Sell max on the Exchange',
    points: [
      'Buy max buys as many shares as your Money and your cap allow.',
      'Sell max sells all your shares there, except any you promised to hold.',
      'Sell orders are gone. Any order you had set will no longer sell for you.',
    ],
  },
  { // Stage 40, sent live 2026-12-22T03:29:56Z.
    id: 'devices40-1', at: Date.parse('2026-12-22T03:29:56Z'), icon: '📱', title: 'Stay signed on at your desktop and your phone',
    points: [
      'Signing on from your phone no longer signs you off on your computer. Messages, calls and settings show up on both.',
      'A call rings everywhere, and stops when you answer on one device. Joining voice on a second device moves you there.',
    ],
  },
  { // Stage 39, sent live 2026-12-22T03:17:12Z.
    id: 'solid39-1', at: Date.parse('2026-12-22T03:17:12Z'), icon: '📅', title: 'Event nights, unread rooms and your password',
    points: [
      'Rooms with new messages now show how many you haven’t read. After a longer break, a “What you missed” window shows which rooms were busy.',
      'Planned event nights show above the chat, in your own time. Click “I’m in” and you get a reminder 15 minutes before.',
      'You can change your password and sign out everywhere else in ⚙ Preferences > Account. Forgot your password? Ask the admin for a reset code.',
      'On your phone, Star Colonies opens a quick check-in to collect and harvest, and voice chat leaves room to read along. Right-click a room (or hold it on a phone) to get its messages as phone notifications.',
    ],
  },
  { // Stage 38: push notifications, sent live 2026-12-22T01:42:47Z.
    id: 'push38-1', at: Date.parse('2026-12-22T01:42:47Z'), icon: '🔔', title: 'Notifications on your phone',
    points: [
      'The AeroChat phone app can now notify you of new TCs, @mentions and friend requests, even when the app is closed. Open ⚙ Preferences > Sounds, find Phone notifications and tap Turn on notifications.',
      'On iPhone this works from the Home Screen app only (Share, then Add to Home Screen, then open AeroChat from the new icon). It needs iOS 16.4 or newer. Notifications say who wrote, not what.',
    ],
  },
  { // Stage 37: pictures and the phone app, sent live 2026-12-22T01:13:58Z.
    id: 'picphone-1', at: Date.parse('2026-12-22T01:13:58Z'), icon: '📱', title: 'Send pictures, and chat from your phone',
    points: [
      'You can send pictures in chat rooms, DMs and groups, and they show right in the chat. Use the 🖼 button, paste a screenshot with Ctrl+V, or drop a picture on the chat. Click a picture to see it full size.',
      'AeroChat works on your phone now: open https://laptop-4cpp5lrv.tail93f07d.ts.net in your phone’s browser and sign in. On Android, tap Install. On iPhone, tap Share, then Add to Home Screen. It gets its own icon and opens full screen like an app.',
      'On a phone, the tabs at the bottom switch between Rooms & Pet, Chat and Friends. A red dot shows when something new is waiting.',
    ],
  },
  { // Stage 36, sent live 2026-12-21T03:59:00Z.
    id: 'holders36-1', at: Date.parse('2026-12-21T03:59:00Z'), icon: '👥', title: 'See who holds shares in your business',
    points: [
      'You can now see who holds shares in your business. Open the Exchange and look under your business: each shareholder is listed with their stake in Money and their tier.',
      'The list shows how many shares each player holds, what they are worth at today’s price and their part of the perk, with the biggest stake first and a total at the bottom.',
      'Only you see this list for your own business. Your shareholders still see only their own stake.',
      'While AeroChat is minimized, Star Colonies and pet game sounds stay quiet. Chat sounds still play so you hear new messages.',
    ],
  },
  {
    id: 'chat35-1', at: Date.parse('2026-12-20T19:43:00Z'), icon: '💬', title: 'TCs, a Requests window, more reactions and a pet that shows its finds',
    points: [
      'IMs are now called TCs. They work just the same, and /tc Name message sends one (/im still works too). DMs are unchanged.',
      'Clicking Requests in the room list now opens it in its own window, so it stays open next to your room, TCs and DMs. You can read and send requests from there.',
      'You can now have up to 20 requests waiting for the admin, up from 5.',
      'Reacting has a new Reactions tab with lots more emoji, and a 👥 list of who reacted with what.',
      'When your pet has found something to show you, click the note to open My Pet. Press Look and it shows you a card with what it found and how it feels about it.',
    ],
  },
  { // Stage 35: only for Edible (`for`). Date `at` to the send time when it goes live.
    id: 'gxrefund35-1', at: Date.parse('2026-12-20T19:43:00Z'), for: ['edible'], icon: '🪐', title: 'Your Galaxy Bubbles are back',
    points: [
      'My Little Galaxy is going away, so you got back every Bubble you spent in the Galaxy Shop: {gxRefund} Bubbles.',
      'That covers the suns, planets, decorations and themes you bought, and every More Orbits upgrade.',
      'They’re already in your Bubbles, ready to spend in the Pet Shop.',
    ],
  },
  {
    id: 'galaxy-shelf-1', at: Date.parse('2026-12-20T19:43:00Z'), icon: '🪐', title: 'My Galaxy is shelved for now',
    points: [
      'My Little Galaxy and the Galaxy Shop are put away for now, so the 🪐 Galaxy buttons are gone. Star Colonies isn’t affected.',
      'Nothing is lost. Your planets, decorations, sun, theme and orbits are all saved, and they come back just as you left them if My Galaxy returns.',
      'Bubbles you didn’t spend stay yours, and the Pet Shop works as before.',
    ],
  },
  {
    id: 'backers34-1', at: Date.parse('2026-12-20T06:21:00Z'), icon: '🤝', title: 'Backing other players pays more, and CEOs come to visit',
    points: [
      'Shares in other players’ businesses now pay more. A stake of 50,000 Money or more gets 25% of the owner’s daily takings, up from 20%, and smaller stakes grow toward it in the same way.',
      'Every share in another player’s business now pays 1% of its worth for each full day you hold it, up from 0.8%.',
      'There is a new Backer’s bonus. For each other player’s business you hold at least 5,000 Money of shares in, your own businesses take in 2% more, up to 10% for five businesses.',
      'Shares in your own business don’t count toward the Backer’s bonus, so the best way to grow your own business is to back other players.',
      'Every business now has a CEO. On the Exchange, send your CEO on a Tourist Liner to another player’s colony with an investment pitch.',
      'A pitch asks for 1,000 Money up to 10% of the business’s share value. You can also ask the investor to hold the shares for up to 72 hours before selling.',
      'The CEO walks around the colony they visit, twice the size of a colonist. The owner of that colony clicks the CEO to see the offer, and it stays open for 24 hours.',
      'Shares bought through a pitch pay the investor twice the usual cut and daily pay for 7 days, and lift the owner’s takings one and a half times as much. Selling them ends the bonus.',
      'Tourist Liners pay more. A holiday now earns 6 hours of the colony’s Money, up from 5, and 6 holidays a day are paid, up from 4.',
      'When tourists or a CEO visit your colony, you can now see them walking around it.',
    ],
  },
  {
    id: 'grow34-1', at: Date.parse('2026-12-20T06:21:00Z'), icon: '🎁', title: 'Rewards grow with your colonies',
    points: [
      'The daily crate, the Star Lantern Drive and the Harrower Mothership, expeditions, explorer finds and the visitor tip now grow with how much Money your colonies make an hour, up to 20 times what they were.',
      'Only Money, Food, Metal, Energy and Minerals grow. Science, Crystal, Titanium, Quantum Fragments, Alien Tech and Bubbles stay the same.',
      'New colonies get the same rewards as before.',
      'You can now finish a construction with Science instead of Money: 2 Science for each Money the rush would cost. Science left over after your research has a use again.',
    ],
  },
  {
    id: 'speed-1', at: Date.parse('2026-12-20T06:04:00Z'), icon: '⚡', title: 'AeroChat opens faster',
    points: [
      'AeroChat now packs its page before sending it. The first time you open it after an update, it downloads about 0.27 MB instead of 1.1 MB: about 4 times less.',
      'When nothing has changed since your last visit, it downloads almost nothing: your computer keeps its copy and only checks that it is still current.',
      'Everything works exactly as before. Updates still show up right away.',
    ],
  },
  {
    id: 'hunger12-1', at: Date.parse('2026-12-19T09:30:00Z'), icon: '🍽️', title: 'Colonists now go 12 hours without Food, not 24',
    points: [
      'If your Food runs out, your colonists now have 12 hours to get more before anyone starves. Until now they had 24 hours.',
      'You still get a message when your Food is running low, and a reminder 6 hours before your colonists start to starve.',
      'Colonists eat and go hungry during the first day after you last played. If you leave with no Food, they can starve for up to 12 hours of that day, so keep some crops growing before a break.',
      'Kids and the last few colonists are never lost to hunger, so a colony can always recover.',
    ],
  },
  {
    id: 'late32-1', at: Date.parse('2026-12-19T09:05:00Z'), icon: '🏛️', title: 'The late game: materials, levels 6 to 10 and Wonders',
    points: [
      'Every business now makes a material each day. Shipwrights make Alloy, Lab Supply businesses make Cores, Cantinas make Luxuries and Trading Posts make Contracts.',
      'The owner of a business keeps most of what it makes. Everyone who holds shares in it gets a part on top, and the bigger the stake, the bigger the part.',
      'Shareholders now get a quarter of their daily cut in that material instead of Money.',
      'Materials can’t be bought at the Galaxy Market or traded. To get a kind you don’t make, buy shares in a business that makes it.',
      'In a Thriving colony or better, buildings can now go up to level 10. Each level above 5 needs materials, and costs 50 Money a day in upkeep.',
      'If you can’t pay the upkeep, those buildings work at level 5 until a day it is paid. Nothing is lost.',
      'Each colony can build one Wonder, and each planet type has its own. It takes three days and needs all four materials, and it gives the colony a lasting bonus.',
      'Warships and Cargo Ships can now be upgraded to level 7 with Alloy and Cores.',
    ],
  },
  {
    id: 'stakes31-1', at: Date.parse('2026-12-19T09:04:00Z'), icon: '🎩', title: 'Every share earns a part, and one business per colony',
    points: [
      'Shares in another player’s business now always earn you part of the owner’s daily takings and part of the business’s perk. Until now you got these only from 25,000 Money of shares.',
      'Your part grows with your stake. Each 1,000 Money of shares gets 0.4% of the takings, so 25,000 gets 10% and 50,000 or more gets 20%, the same as Partners and Co-owners got before.',
      'Your part of the perk grows too: 2% of it for each 1,000 Money up to 25,000, then more slowly up to 75% at 50,000. Nobody gets less than before.',
      'Backer, Partner and Co-owner are still shown next to a business, but now they only say how big your stake is.',
      'You can now run one business in each of your colonies, and only open it in a Thriving colony or better. Starting a business costs the same as before.',
      'If a colony drops below Thriving, its business keeps running but takes in only 60% of its usual takings until the colony is Thriving again.',
      'If you already run more than one business in a colony, you keep them all. You just can’t open another one there.',
    ],
  },
  {
    id: 'hunger24-1', at: Date.parse('2026-12-19T08:00:00Z'), icon: '🍽️', title: 'Colonists can now go 24 hours without Food',
    points: [
      'If your Food runs out, your colonists now have 24 hours to get more before anyone starves. Until now they had only 2 hours.',
      'The 24 hours start when your Food runs out. A colony that was already going without Food keeps the hours it has used, and colonists who were already lost do not come back.',
      'You get a message when your Food is running low, and a reminder 6 hours before your colonists start to starve. The colony screen shows how long is left.',
      'Once your colonists have Food again, they recover from hunger twice as fast as they got hungry.',
      'Colonists only eat and go hungry during the first day after you last played. After that, the clock stops until you come back.',
    ],
  },
  {
    id: 'buyany-1', at: Date.parse('2026-12-19T07:00:00Z'), icon: '🪙', title: 'Buy any amount at the Market',
    points: [
      'At the 🪙 Galaxy Market you can now buy any amount of a good, not only whole lots. Type the amount you want, or press Max to buy as much as you can.',
      'Every piece costs the same however much you buy, so twice as much costs twice as much. Each purchase is rounded up to whole Money.',
      'The Market sells you the same total amount each day as before. It is now counted in single pieces instead of lots.',
      'Every purchase raises the price a little for everyone, more for bigger purchases. Alien Tech still cannot be bought.',
    ],
  },
  {
    id: 'move-1', at: Date.parse('2026-12-19T06:00:00Z'), icon: '🚚', title: 'Move people to your other colonies', open: 'people',
    points: [
      'You can now send a family, kids included, or up to 6 grown-ups to another of your colonies by shuttle. You will find this in the 👪 People tab.',
      'Each grown-up costs 🪙 75 Money, or half an hour of your Money income if that is more, plus 🌽 20 Food. Kids travel at half price.',
      'Grown-ups start working as soon as they land, so moving people is the quickest way to staff a new colony. A baby starts working when it turns 12, which takes 12 hours.',
      'The colony they move to needs a free home for them. The colony they leave always keeps at least 2 colonists, including a grown-up.',
      'Nobody can move while raiders are on their way to either colony. You can have up to 2 shuttles flying at the same time.',
    ],
  },
  {
    id: 'citizens-1', at: Date.parse('2026-12-19T05:00:00Z'), icon: '👪', title: 'Your colonists have lives now', open: 'people',
    points: [
      'Every colonist now has a name, an age, a family and a home. Meet them in the new 👪 People tab.',
      'Each level of a Habitat Dome is a home for one family. Babies are born to families that have room at home, so build more dome levels to make room for them.',
      'Kids grow up fast: one year of their life takes one hour, and they start working at age 12.',
      'Raiders never take kids, and when Food runs out the kids are fed first. Raid reports now name the grown-ups who were lost.',
      'Kids and babies have their own look, and each family wears its own suit colour.',
    ],
  },
  {
    id: 'labs-1', at: Date.parse('2026-12-19T04:59:00Z'), icon: '🔬', title: 'Expeditions, the museum and Research Labs',
    points: [
      'Signals now appear on the Star Map. Send ships on expeditions to them, and choose what your crew does when something happens on the way.',
      'You can fill supply orders at the Hub, collect finds from expeditions for the discovery museum, and throw feasts in your colonies.',
      'Your colonists now eat Food every hour. If your Food runs out, they start to starve after 12 hours without any, so keep some crops growing. Space Carrot seeds are free.',
      'Research Labs make all of your research faster. The highest research tiers now need a lot more Science.',
      'The highest building levels now take much longer to build. A level that raiders knocked down is rebuilt at the old, faster speed.',
    ],
  },
];

// Stage 33: the note about the new chat layout. It is not in the list above: the server shows it once to everyone
// who signed up before the admin first turned the new layout on, at that moment (its `at` is set then).
module.exports.layout = {
  id: 'layout33-1', icon: '🧭', title: 'AeroChat has a new layout',
  points: [
    'The chat has moved into a new layout. Everything you know is still here, with the same windows, buttons, pictures and pets, but some things are in new places.',
    'The new column of buttons on the far left takes you to your friends and messages, the chat rooms, My Pet, the Pet Shop, My Little Galaxy and Star Colonies.',
    'Chat rooms are listed on the left. Your name, status and mood are at the bottom of that column, with your pet just above them.',
    'Each message now shows the sender’s picture, name and time above what they wrote. Messages someone sends one after another are grouped together.',
    'The people in your room are listed on the right. Your Buddy List is under the Friends button at the top of the left column.',
    'You can pick Light, Dark or Auto in Preferences, under General. Auto is light in the day and dark at night, going by the clock on your computer.',
    'Instant messages still open in their own small window, just like before.',
  ],
};
