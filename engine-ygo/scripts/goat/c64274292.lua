--メテオ・レイン
--Meteorain
--Learn Retro goat version: can be activated only in your turn from the Draw Phase to the end of the Battle Phase, never in the Damage Step, Main Phase 2 or the End Phase (goatformat.com ruling: "you cannot activate it during the Damage Step, Main Phase 2, your End Phase, or your opponent's turn").
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	e1:SetCondition(s.condition)
	e1:SetOperation(s.activate)
	c:RegisterEffect(e1)
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	local ph=Duel.GetCurrentPhase()
	return Duel.IsTurnPlayer(tp) and ph<PHASE_MAIN2 and ph~=PHASE_DAMAGE and ph~=PHASE_DAMAGE_CAL
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
	local e1=Effect.CreateEffect(e:GetHandler())
	e1:SetType(EFFECT_TYPE_FIELD)
	e1:SetCode(EFFECT_PIERCE)
	e1:SetTargetRange(LOCATION_MZONE,0)
	e1:SetReset(RESET_PHASE|PHASE_END)
	Duel.RegisterEffect(e1,tp)
end