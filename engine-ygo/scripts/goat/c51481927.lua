--魔法吸収
--Spell Absorption
--Learn Retro goat version: the 500 Life Points are gained the moment a Spell Card is activated while this card is face-up, with no chain and before anyone can respond (goatformat.com ruling: "applied when the Spell Card is activated. You cannot chain to this effect. The effect is applied immediately"); if that activation is then negated (Magic Jammer), the 500 are taken back, so a negated Spell gives none (ruling: "If the activation of a Spell Card is negated by Magic Jammer, etc., then you will not gain Life Points"). Zack, 2026-12-01: the ruling wins over our card text.
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	c:RegisterEffect(e1)
	--a Spell Card is activated while this card is active: the Life Points are owed
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e2:SetCode(EVENT_CHAINING)
	e2:SetRange(LOCATION_SZONE)
	e2:SetOperation(s.regop)
	c:RegisterEffect(e2)
end
function s.regop(e,tp,eg,ep,ev,re,r,rp)
	if not (re:IsHasType(EFFECT_TYPE_ACTIVATE) and re:IsSpellEffect()) or re:GetHandler()==e:GetHandler() then return end
	Duel.Hint(HINT_CARD,0,id)
	Duel.Recover(tp,500,REASON_EFFECT)
	--kept by the duel, not this card: if this activation is negated later in the chain, the 500 are taken back
	local cid=Duel.GetChainInfo(ev,CHAININFO_CHAIN_ID)
	local e1=Effect.CreateEffect(e:GetHandler())
	e1:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e1:SetCode(EVENT_CHAIN_NEGATED)
	e1:SetLabel(cid)
	e1:SetOperation(s.undoop)
	e1:SetReset(RESET_CHAIN)
	Duel.RegisterEffect(e1,tp)
end
function s.undoop(e,tp,eg,ep,ev,re,r,rp)
	if Duel.GetChainInfo(ev,CHAININFO_CHAIN_ID)~=e:GetLabel() then return end
	Duel.SetLP(tp,math.max(0,Duel.GetLP(tp)-500))
	e:Reset()
end
