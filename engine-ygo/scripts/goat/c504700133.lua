--王家の呪い
--Curse of Royal
--Learn Retro goat version: only answers a card that destroys 1 (and only 1) Spell/Trap: one that targets it or negates and destroys it (MST, Dust Tornado, Magic Jammer, Solemn Judgment, Seven Tools...), never a destroy-all card like Heavy Storm or Harpie's Feather Duster even when it would hit only 1 card (goatformat.com rulings: "You cannot use Curse of Royal against Heavy Storm or Harpie's Feather Duster").
local s,id=GetID()
function s.initial_effect(c)
	--Negate
	local e1=Effect.CreateEffect(c)
	e1:SetCategory(CATEGORY_NEGATE+CATEGORY_DESTROY)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_CHAINING)
	e1:SetCondition(s.condition)
	e1:SetTarget(s.target)
	e1:SetOperation(s.operation)
	c:RegisterEffect(e1)
end
function s.cfilter(c)
	return c:IsOnField() and c:IsSpellTrap()
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	if not re:IsHasType(EFFECT_TYPE_ACTIVATE) or not Duel.IsChainNegatable(ev) then return false end
	local ex,tg,tc=Duel.GetOperationInfo(ev,CATEGORY_DESTROY)
	if not (ex and tg~=nil and tc==1 and tg:FilterCount(s.cfilter,nil)==#tg) then return false end
	--a destroy-all card (no target, no negation) never counts as destroying 1 Spell/Trap
	return re:IsHasProperty(EFFECT_FLAG_CARD_TARGET) or Duel.GetOperationInfo(ev,CATEGORY_NEGATE)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_NEGATE,eg,1,0,0)
	if re:GetHandler():IsDestructable() and re:GetHandler():IsRelateToEffect(re) then
		Duel.SetOperationInfo(0,CATEGORY_DESTROY,eg,1,0,0)
	end
end
function s.operation(e,tp,eg,ep,ev,re,r,rp)
	if Duel.NegateActivation(ev) and re:GetHandler():IsRelateToEffect(re) then
		Duel.Destroy(eg,REASON_EFFECT)
	end
end
