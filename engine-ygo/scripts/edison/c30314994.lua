--エレメント・ドラゴン
--Element Dragon (GOAT)
--Learn Retro edison version (same as the Goat one, ported from its Goat-era script; the Edison text and rulings say the same, shared cards 2026-12-02): a WIND monster destroyed by this battle no longer counts, so destroying the only WIND monster gives no second attack (goatformat.com ruling: "you cannot attack again because there is no longer a WIND monster on the field").
--Battle destroyed registers while the mosnter is on field
local s,id=GetID()
function s.initial_effect(c)
	--atk
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE)
	e1:SetProperty(EFFECT_FLAG_SINGLE_RANGE)
	e1:SetRange(LOCATION_MZONE)
	e1:SetCode(EFFECT_UPDATE_ATTACK)
	e1:SetValue(500)
	e1:SetCondition(s.atkcon)
	c:RegisterEffect(e1)
	--chain attack
	local e2=Effect.CreateEffect(c)
	e2:SetDescription(aux.Stringid(id,0))
	e2:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_O)
	e2:SetCode(EVENT_BATTLED)
	e2:SetCondition(s.atcon)
	e2:SetOperation(s.atop)
	c:RegisterEffect(e2)
end
function s.atkcon(e)
	return Duel.IsExistingMatchingCard(aux.FaceupFilter(Card.IsAttribute,ATTRIBUTE_FIRE),0,LOCATION_MZONE,LOCATION_MZONE,1,nil)
end
function s.atcon(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	local attg=Duel.GetAttackTarget()
	return attg and Duel.GetAttacker()==c and attg:IsControler(1-tp) and attg:IsBattleDestroyed() and c:CanChainAttack()
		and Duel.IsExistingMatchingCard(s.windfilter,tp,LOCATION_MZONE,LOCATION_MZONE,1,nil)
end
function s.windfilter(c)
	return c:IsFaceup() and c:IsAttribute(ATTRIBUTE_WIND) and not c:IsStatus(STATUS_BATTLE_DESTROYED)
end
function s.atop(e,tp,eg,ep,ev,re,r,rp)
	Duel.ChainAttack()
end
