import type { SwapRequest } from '../../types'
import { describeRecord } from '../../utils/records'

/** Who teaches what, said as an offer while pending and as fact once booked, plus a short deal line. */
export function describeDeal(request: SwapRequest, myId: string, firstName: string, skillNames: Map<string, string>) {
  const skill = skillNames.get(request.skillId) ?? 'a skill'
  const returnSkill = request.returnSkillId ? (skillNames.get(request.returnSkillId) ?? 'a skill') : null
  const isTwoWay = request.swapType === 'two_way'
  const iTeach = request.teacherId === myId
  const isPending = request.status === 'pending'
  const mine = iTeach ? skill : returnSkill
  const theirs = iTeach ? returnSkill : skill

  const headline = isTwoWay
    ? isPending ? `You'd teach ${mine}, ${firstName} would teach ${theirs}` : `You teach ${mine}, ${firstName} teaches ${theirs}`
    : iTeach
      ? isPending ? `You'd teach ${firstName} ${skill}` : `You teach ${firstName} ${skill}`
      : isPending ? `You'd learn ${skill} from ${firstName}` : `You learn ${skill} from ${firstName}`

  // A request the other member sent carries their record, which is what accepting rests on.
  const kind = isTwoWay ? 'Two-way swap' : 'One-way session'
  const isTheirs = request.requesterId !== myId
  const dealLine = isPending && isTheirs ? `${kind} · ${describeRecord(request.requesterRecord)}` : kind

  return { headline, dealLine }
}
