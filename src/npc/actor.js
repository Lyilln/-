/* 一個人物＝人格 person ＋ 外觀編號 look ＋ 自己的狀態。換外觀只改 look，記憶、關係、行程都不動。 */
export const createActor = (person, look) => ({ person: person.id, look, mood: { ...person.baseMood }, tired: 0, memory: [], bonds: {}, doing: null });
export function changeLook(actor, look) { actor.look = look; return actor; }
