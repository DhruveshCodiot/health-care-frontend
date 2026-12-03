import { db } from '../db';
import { createRandom } from '../random';
import { hashString } from '@/utils/helpers';
// Registers db.staff (nurses appear in the messaging directory).
import './staff';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * Seed threads. `them` lines come from the other participant, `me` lines from the
 * signed-in user. `{me}` is replaced with the user's first name.
 */
const SCRIPTS = [
  {
    role: 'doctor',
    department: 'Emergency',
    lines: [
      ['them', "{me}, we've got an incoming MI in bay 3 — can you consult?"],
      ['me', 'On my way down. Has troponin been sent?'],
      ['them', 'Yes, STAT. ECG shows ST elevation in II, III, aVF.'],
      ['me', "Inferior STEMI. Activate the cath lab, I'll take over from here."],
      ['them', 'Cath lab notified. Thanks for the quick response.'],
    ],
  },
  {
    role: 'nurse',
    lines: [
      ['them', "Bed 12's post-op pain score is 7/10 despite PRN morphine."],
      ['me', "Let's add scheduled paracetamol and review the PCA settings."],
      ['them', 'Will do. She has a new productive cough too — chest X-ray?'],
      ['me', 'Yes please, portable film.'],
      ['them', 'Good call. Page me when the film is back.'],
    ],
  },
  {
    role: 'doctor',
    lines: [
      ['them', 'Lab flagged a potassium of 6.1 on the patient in 214B.'],
      ['me', 'Thanks — repeat it on a non-haemolysed sample and get an ECG.'],
      ['them', 'Repeat came back 5.4, ECG unchanged.'],
      ['me', 'Perfect, thank you Priya.'],
    ],
  },
  {
    role: 'doctor',
    lines: [
      ['them', 'Can you review the CT for the 58-year-old with abdominal pain?'],
      ['me', 'Looking now.'],
      ['them', 'Radiology mentioned possible early appendicitis.'],
      ['them', 'Surgery is asking whether we want them to see her today.'],
    ],
  },
  {
    role: 'nurse',
    lines: [
      ['me', 'Is the warfarin dose for Mr. Patel held tonight?'],
      ['them', 'Yes — INR was 4.2 this morning, pharmacy advised holding.'],
      ['me', 'Great, recheck INR in the morning please.'],
      ['them', 'Added to the morning bloods.'],
    ],
  },
  {
    role: 'doctor',
    lines: [
      ['them', 'We need two ICU beds by 18:00 for elective post-op cases.'],
      ['me', 'One should free up after the 14:00 step-down transfer.'],
      ['them', "Thanks. I'll check with bed management for the second."],
    ],
  },
  {
    role: 'nurse',
    lines: [
      ['them', 'Reminder: rota swap for Saturday night is confirmed.'],
      ['me', 'Thanks for sorting it!'],
    ],
  },
  {
    role: 'doctor',
    lines: [
      ['them', 'Paediatric referral: 6-year-old with recurrent wheeze, can you see him Thursday?'],
      ['me', 'Thursday 10:30 works. Please send the spirometry results.'],
      ['them', 'Sent to your inbox. Thank you!'],
    ],
  },
];

const AUTO_REPLIES = [
  "Thanks, noted — I'll update you shortly.",
  'Got it. On it now.',
  'Understood, will follow up after rounds.',
  "Thanks! I'll check and get back to you.",
  'Received. Let me know if anything changes.',
];

/** Everyone the signed-in user can message: doctors plus nursing staff. */
export const getDirectory = () => {
  const doctors = db.doctors.map((doctor) => ({
    id: doctor.id,
    name: doctor.name,
    role: 'doctor',
    title: doctor.specialization,
    department: doctor.departmentName,
  }));
  const nurses = (db.staff ?? [])
    .filter((member) => member.role === 'nurse')
    .map((member) => ({
      id: member.id,
      name: `Nurse ${member.name}`,
      role: 'nurse',
      title: 'Registered Nurse',
      department: member.departmentName,
    }));
  return [...doctors, ...nurses].map((contact) => ({
    ...contact,
    online: createRandom(Math.abs(hashString(contact.id)) + new Date().getHours()).bool(0.55),
  }));
};

const makeMessage = (conversationId, index, fromMe, body, createdAt, senderName) => ({
  id: `${conversationId}-M${index}`,
  conversationId,
  fromMe,
  senderName,
  body,
  createdAt: new Date(createdAt).toISOString(),
});

const seedConversations = (user) => {
  const rnd = createRandom(Math.abs(hashString(user.id)) + 11);
  const directory = getDirectory().filter((contact) => contact.id !== user.doctorId);
  const used = new Set();
  const pickContact = (role, department) => {
    const pool = directory.filter(
      (contact) =>
        contact.role === role &&
        !used.has(contact.id) &&
        (!department || contact.department === department),
    );
    const contact = rnd.pick(pool.length ? pool : directory.filter((c) => !used.has(c.id)));
    used.add(contact.id);
    return contact;
  };

  let endAt = Date.now() - 2 * HOUR_MS;
  return SCRIPTS.map((script, scriptIndex) => {
    const participant = pickContact(script.role, script.department);
    const id = `CNV-${user.id}-${scriptIndex + 1}`;
    const gaps = script.lines.map(() => rnd.int(4, 35) * MINUTE_MS);
    let at = endAt - gaps.reduce((sum, gap) => sum + gap, 0);
    const messages = script.lines.map(([who, text], index) => {
      at += gaps[index];
      const fromMe = who === 'me';
      return makeMessage(
        id,
        index + 1,
        fromMe,
        text.replace('{me}', user.firstName),
        at,
        fromMe ? 'You' : participant.name,
      );
    });
    // A couple of threads have unread replies: everything after the user's last message.
    const last = messages[messages.length - 1];
    const lastSent = [...messages].reverse().find((message) => message.fromMe);
    const readAt =
      (scriptIndex === 0 || scriptIndex === 3) && lastSent ? lastSent.createdAt : last.createdAt;
    endAt -= rnd.int(3, 14) * HOUR_MS;
    return { id, participant, messages, readAt };
  });
};

/** Lazily seeded, per-user conversation store. */
const store = new Map();

export const getUserConversations = (user) => {
  if (!store.has(user.id)) store.set(user.id, seedConversations(user));
  return store.get(user.id);
};

/** Messages that have "arrived" (scheduled auto-replies stay hidden until due). */
export const visibleMessages = (conversation, now = Date.now()) =>
  conversation.messages.filter((message) => new Date(message.createdAt).getTime() <= now);

export const unreadCount = (conversation, now = Date.now()) =>
  visibleMessages(conversation, now).filter(
    (message) => !message.fromMe && message.createdAt > conversation.readAt,
  ).length;

export const toConversationSummary = (conversation) => {
  const messages = visibleMessages(conversation);
  const last = messages[messages.length - 1] ?? null;
  return {
    id: conversation.id,
    participant: conversation.participant,
    lastMessage: last && { body: last.body, createdAt: last.createdAt, fromMe: last.fromMe },
    unread: unreadCount(conversation),
    updatedAt: last?.createdAt ?? conversation.createdAt,
  };
};

export const createConversation = (user, contact) => {
  const conversations = getUserConversations(user);
  const conversation = {
    id: `CNV-${user.id}-${Date.now().toString(36)}`,
    participant: contact,
    messages: [],
    readAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  conversations.unshift(conversation);
  return conversation;
};

/** Append the user's message and schedule a short, seeded reply from the participant. */
export const appendMessage = (conversation, body) => {
  const now = Date.now();
  const index = conversation.messages.length + 1;
  const sent = makeMessage(conversation.id, index, true, body, now, 'You');
  const replyText =
    AUTO_REPLIES[
      createRandom(index + Math.abs(hashString(conversation.id))).int(0, AUTO_REPLIES.length - 1)
    ];
  const reply = makeMessage(
    conversation.id,
    index + 1,
    false,
    replyText,
    now + 4000,
    conversation.participant.name,
  );
  conversation.messages.push(sent, reply);
  conversation.readAt = sent.createdAt;
  return sent;
};
