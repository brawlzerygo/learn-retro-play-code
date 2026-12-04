--パイナップル爆弾
--Pineapple Blast
--Learn Retro edison version (same as the Goat one; the Edison rulings say the same, shared cards 2026-12-02): can only be activated as Chain Link 1 right after the Normal Summon, so not on top of Marauding Captain's Special Summon effect, per the Goat rulings "Pineapple Blast cannot be activated if the player summoning Marauding Captain chooses to use the Special Summoning effect" and "Pineapple Blast is Step 1 of the chain and Trap Hole is Step 2".
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_DESTROY)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_SUMMON_SUCCESS)
	e1:SetCondition(s.condition)
	e1:SetTarget(s.target)
	e1:SetOperation(s.activate)
	c:RegisterEffect(e1)
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	return ep==tp and Duel.GetCurrentChain()==0 and Duel.GetFieldGroupCount(tp,0,LOCATION_MZONE)>Duel.GetFieldGroupCount(tp,LOCATION_MZONE,0)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	local g=Duel.GetFieldGroup(tp,0,LOCATION_MZONE)
	local ct=Duel.GetFieldGroupCount(tp,0,LOCATION_MZONE)-Duel.GetFieldGroupCount(tp,LOCATION_MZONE,0)
	Duel.SetOperationInfo(0,CATEGORY_DESTROY,g,ct,0,0)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
	local ct=Duel.GetFieldGroupCount(tp,LOCATION_MZONE,0)
	if Duel.GetFieldGroupCount(tp,0,LOCATION_MZONE)-ct<=0 then return end
	local g=Duel.GetFieldGroup(tp,0,LOCATION_MZONE)
	Duel.Hint(HINT_SELECTMSG,1-tp,aux.Stringid(id,1))
	local dg=g:Select(1-tp,ct,ct,nil)
	Duel.HintSelection(dg,true)
	Duel.Destroy(g-dg,REASON_EFFECT)
end