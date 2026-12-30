# ADR-0137: Tell the children's stories with sounds placed on the words

## Status

Accepted

## Context

Strobi reads the stories of « Bible Strong Kids » aloud (ADR-0133), with music, places and noises
around the voice. There are 386 stories, seven languages, and later more than one voice.

A finished mix per story and voice would weigh the most, would have to be made again for each voice or
language, and would lose the sentences a parent has chosen to hide. The pages also have to turn with
the voice.

## Decision

### Nothing is mixed ahead

A voice is one file. Each music, place and noise is one file too, shared by every story. A **score**
says, per story, what is heard from which mark to which mark, and where the voice waits for a noise.
A **mark** is a named moment of the text; each voice knows the second at which it passes it, from the
times of its characters. The application puts them together on the device
(`apps/expo/src/features/kids/listen`): `score.ts` turns a score and a voice into times, with no sound,
and `player.ts` plays them.

- The voice is the clock while it speaks, and a timer replaces it while it waits.
- One score serves every voice and language: only the marks are placed again in each text.
- The voice turns the pages, and a page turned by hand moves the voice.
- The words take a colour as they are said, and the bar of the page fills with the voice. The time of
  each word is a file of its own, asked for with the first story told: without it, only the colour is
  missing.
- The hard sentences a reader hides are not said.

Phones play it with `expo-audio`, already in the binary, so it can reach them over the air. The web
uses Web Audio, whose loops leave no gap; there the voice comes through an audio tag, so that it is
heard before all of it has come. Until it can speak, only the sounds of the first second share the
network with it: on a slow one the story starts after a few seconds rather than twenty.

### Two versions, for the slow networks

Every voice and sound also exists light: 48 kbit/s, mono, 24 kHz, against 128 for a voice and 112 for a
sound. The application chooses (`listen/speed.ts`): light under about 1.5 Mbit/s, measured on what it
really downloads, or before that from what the device says of its network. When a voice makes the story
wait for a second and a half, at its beginning or in its middle, the light one goes on at the same
place. On a slow network the voice comes first: the story begins without waiting for the music, which
fades in once it is here. The sounds come one at a time there, while the voice has
ten seconds in hand. A file kept on the device always comes before the network.

HLS does this for one stream cut in segments of a few seconds. Here the 386 stories are short, and
fifteen sounds start on given words over each: cut in segments, they would be hundreds of thousands of
files, need a library in the browsers without HLS, and be harder to keep offline. Two whole files and a
player that already knows how to go on at a given second give the same result.

### Prepared in a workshop

Voices and sounds are made ahead at ElevenLabs in the workshop
(`apps/resource-studio/workflows/kids-stories/audio`), checked against the texts of the application,
then served by the media host with the stories. `kids/audio.json` is a pointer of its own: a story can
get its voice without the pictures and texts being built again, and a language without voices simply
offers none. The voices of some languages are made on demand instead, from texts prepared the same way
(ADR-0138).

ElevenLabs gives the time of each letter, but in one voice out of seven these times drift from the sound
by up to two and a half seconds: a noise then stopped the voice in the middle of a word. The workshop therefore
listens to every voice again with an open speech recognition model, puts the words back where they are
heard, and lets the voice wait only in a real silence.

### Who hears what

The storyteller on the page is one drawing moved by the application. Her mouth is read from the letters
of each word, spread over the time the word is said in, by rules for each language: no letter's time is
kept. Her face follows the directions the voice was given, published by language in `moods`. Without that
document she speaks with a calm face.

The first story of each series is free for everyone. The others belong to Premium, and are not offered
where Premium is not sold.

## Consequences

- Changing a level, a place or a noise costs nothing and needs neither a new voice nor an application.
- A corrected text needs its voice again: the build refuses a voice that says something else.
- A phone opens several small files at once. They are opened ahead, and a sound late or missing is skipped
  rather than holding back the voice. A voice cut in its middle is waited for, then opened again once where
  it was; the reader is then told why it does not come.
- The files are public, like the pictures: Premium decides what the application offers.
- `audio.json` is kept on the device like `catalog.json`: the voices are offered without a network, and a
  newer pointer serves from the next launch.
- Keeping a series offline brings its voices in the reader's language with its pictures, and the sounds
  they need: about 20 MB of voices a series, over sounds the series share (47 MB in all). Without Premium
  only the first story's voice comes. « All the pictures » never brings the voices (700 MB).
- On a phone a sound is brought whole, kept, then heard, so it is paid for once by the reader's mobile
  plan. A voice made ahead is streamed, and kept only with its series.
- What the last word of RevenueCat said about Premium holds without a network until its end
  (`heldPremiumAtom`), so that what is kept can be heard on a journey.
