--体力増強剤スーパーZ
--Nutrient Z
--Learn Retro goat version (ported from the Edison version, 2026-12-02; the goatformat.com rulings say the same): it activates during damage calculation, so Kuriboh (or another damage-calculation effect other than Nutrient Z) can't be chained to it (Edison rulings archive, Nutrient Z).
local s,id=GetID()
--plays in place of the Goat-era version (id 504700051), whose alias is the card
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCategory(CATEGORY_RECOVER)
	e1:SetCode(EVENT_PRE_DAMAGE_CALCULATE)
	e1:SetCondition(s.condition)
	e1:SetTarget(s.target)
	e1:SetOperation(s.activate)
	c:RegisterEffect(e1)
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	return Duel.GetBattleDamage(tp)>=2000
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_RECOVER,nil,0,tp,4000)
	Duel.SetChainLimit(s.chlimit)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
	Duel.Recover(tp,4000,REASON_EFFECT)
end
function s.chlimit(e,rp,tp)
	return e:GetHandler():IsCode(id) or e:GetCode()~=EVENT_PRE_DAMAGE_CALCULATE
end