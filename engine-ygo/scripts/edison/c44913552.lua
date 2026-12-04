--タイム・イーター
--Timeater
--Learn Retro edison version (same as the Goat one; the Edison rulings say the same, shared cards 2026-12-02): the skip applies even when Timeater is destroyed in the same battle (goatformat.com ruling: the effect still applies when it and the other monster destroy each other), so the trigger no longer needs it on the field.
local s,id=GetID()
function s.initial_effect(c)
	--skip draw
	local e2=Effect.CreateEffect(c)
	e2:SetDescription(aux.Stringid(id,0))
	e2:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_F)
	e2:SetCode(EVENT_BATTLE_DESTROYING)
	e2:SetOperation(s.skipop)
	c:RegisterEffect(e2)
end
function s.skipop(e,tp,eg,ep,ev,re,r,rp)
	local e1=Effect.CreateEffect(e:GetHandler())
	e1:SetType(EFFECT_TYPE_FIELD)
	e1:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
	e1:SetTargetRange(0,1)
	e1:SetCode(EFFECT_SKIP_M1)
	e1:SetReset(RESET_PHASE|PHASE_MAIN1|RESET_OPPO_TURN)
	Duel.RegisterEffect(e1,tp)
end
