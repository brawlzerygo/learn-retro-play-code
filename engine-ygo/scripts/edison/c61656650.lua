--悲劇の引き金
--Remote Revenge
--Learn Retro edison version: it can also be chained to an effect that targets 1 of your monsters plus cards that aren't monsters (Icarus Attack); only the monster target is changed (Edison rulings for Remote Revenge).
local s,id=GetID()
function s.initial_effect(c)
	--Special summon
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetProperty(EFFECT_FLAG_CARD_TARGET)
	e1:SetCode(EVENT_CHAINING)
	e1:SetCondition(s.efcon)
	e1:SetTarget(s.eftg)
	e1:SetOperation(s.efop)
	c:RegisterEffect(e1)
end
function s.efcon(e,tp,eg,ep,ev,re,r,rp)
	if not re:IsHasProperty(EFFECT_FLAG_CARD_TARGET) then return false end
	local g=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
	if not g or #g==0 then return false end
	--Edison: exactly 1 monster among the targets, yours, and it is to be destroyed
	local mg=g:Filter(Card.IsLocation,nil,LOCATION_MZONE)
	if #mg~=1 then return false end
	local tc=mg:GetFirst()
	local ex,dg=Duel.GetOperationInfo(ev,CATEGORY_DESTROY)
	return tc:IsControler(tp) and dg and dg:IsContains(tc)
end
function s.filter(c,ct)
	return Duel.CheckChainTarget(ct,c)
end
function s.eftg(e,tp,eg,ep,ev,re,r,rp,chk,chkc)
	if chkc then return false end
	if chk==0 then return Duel.IsExistingTarget(s.filter,tp,0,LOCATION_MZONE,1,nil,ev) end
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_TARGET)
	Duel.SelectTarget(tp,s.filter,tp,0,LOCATION_MZONE,1,1,nil,ev)
end
function s.efop(e,tp,eg,ep,ev,re,r,rp)
	local tf=re:GetTarget()
	local tc=Duel.GetFirstTarget()
	if tc and tc:IsRelateToEffect(e) and Duel.CheckChainTarget(ev,tc) then
		--Edison: swap only the monster target, keep the others
		local og=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
		local g=og:Filter(aux.NOT(Card.IsLocation),nil,LOCATION_MZONE)
		g:AddCard(tc)
		Duel.ChangeTargetCard(ev,g)
	end
end