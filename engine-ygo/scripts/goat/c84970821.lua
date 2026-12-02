--暗黒の呪縛
--Curse of Darkness
--Learn Retro goat version: the 1000 damage is owed when a Spell Card is activated while it is face-up and is dealt as that chain link starts to resolve, even if Curse of Darkness has left the field by then (MST on it still costs 1000); a negated activation (Magic Jammer) deals none (goatformat.com rulings: "Even if your opponent targets your face-up Curse of Darkness with Mystical Space Typhoon, he/she takes 1000 damage before Mystical Space Typhoon resolves", "If the Spell Card's activation is negated ... no damage is inflicted").
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	c:RegisterEffect(e1)
	--a Spell Card is activated while this card is active: the damage is owed
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_CONTINUOUS+EFFECT_TYPE_FIELD)
	e2:SetCode(EVENT_CHAINING)
	e2:SetRange(LOCATION_SZONE)
	e2:SetOperation(s.regop)
	c:RegisterEffect(e2)
end
function s.regop(e,tp,eg,ep,ev,re,r,rp)
	if not (re:IsHasType(EFFECT_TYPE_ACTIVATE) and re:IsSpellEffect()) then return end
	local cid=Duel.GetChainInfo(ev,CHAININFO_CHAIN_ID)
	--kept by the duel, not this card, so it is still dealt if Curse of Darkness leaves the field first
	local e1=Effect.CreateEffect(e:GetHandler())
	e1:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e1:SetCode(EVENT_CHAIN_SOLVING)
	e1:SetLabel(cid)
	e1:SetOperation(s.damop)
	e1:SetReset(RESET_CHAIN)
	Duel.RegisterEffect(e1,tp)
end
function s.damop(e,tp,eg,ep,ev,re,r,rp)
	if Duel.GetChainInfo(ev,CHAININFO_CHAIN_ID)~=e:GetLabel() then return end
	Duel.Damage(rp,1000,REASON_EFFECT)
	e:Reset()
end
