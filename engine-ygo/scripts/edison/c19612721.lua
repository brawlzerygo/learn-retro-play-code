--円盤闘士
--Disc Fighter (GOAT)
--Always trigger when attacking a monster, checks for it being in defense and having 2000+ def at resolution
--Triggers on EVENT_PRE_DAMAGE_CALCULATE
--Learn Retro edison version (YGOPro's Goat-era script; shared cards 2026-12-03): Edison ruling: "You destroy a monster with Disc Fighter's effect during the calculate damage portion but before the apply damage portion of damage calculation" and "after it is flipped face-up you can use Micro Ray to cause the DEF to go below 2000, and the...
local s,id=GetID()
function s.initial_effect(c)
	--destroy
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_DESTROY)
	e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_F)
	e1:SetCode(EVENT_PRE_DAMAGE_CALCULATE)
	e1:SetTarget(s.destg)
	e1:SetOperation(s.desop)
	c:RegisterEffect(e1)
end
function s.destg(e,tp,eg,ep,ev,re,r,rp,chk)
	local t=Duel.GetAttackTarget()
	if chk==0 then return Duel.GetAttacker()==e:GetHandler() and t~=nil end
	Duel.SetOperationInfo(0,CATEGORY_DESTROY,t,1,0,0)
end
function s.desop(e,tp,eg,ep,ev,re,r,rp)
	local t=Duel.GetAttackTarget()
	if t~=nil and t:IsRelateToBattle() and not t:IsAttackPos() and t:IsDefenseAbove(2000) then
		Duel.Destroy(t,REASON_EFFECT)
	end
end
