--幻影のゴラ亀
--Gora Turtle of Illusion
--Learn Retro goat version (ported from the Edison version, 2026-12-02; the goatformat.com rulings say the same): an opponent's Spell/Trap that targets it is only negated, not destroyed (an Equip Spell stays equipped), per its Edison text and rulings.
local s,id=GetID()
function s.initial_effect(c)
	--disable
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_FIELD)
	e1:SetCode(EFFECT_DISABLE)
	e1:SetRange(LOCATION_MZONE)
	e1:SetTargetRange(LOCATION_SZONE,LOCATION_SZONE)
	e1:SetTarget(s.distg)
	c:RegisterEffect(e1)
	--disable effect
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e2:SetCode(EVENT_CHAIN_SOLVING)
	e2:SetRange(LOCATION_MZONE)
	e2:SetOperation(s.disop)
	c:RegisterEffect(e2)
	--Double Snare
	aux.DoubleSnareValidity(c,LOCATION_MZONE)
end
function s.distg(e,c)
	return c:IsControler(1-e:GetHandlerPlayer()) and c:IsHasCardTarget(e:GetHandler())
end
function s.disop(e,tp,eg,ep,ev,re,r,rp)
	if rp==tp or not re:IsSpellTrapEffect() then return end
	if not re:IsHasProperty(EFFECT_FLAG_CARD_TARGET) then return end
	local g=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
	if not g or #g==0 then return end
	if g:IsContains(e:GetHandler()) then
		Duel.NegateEffect(ev)
	end
end