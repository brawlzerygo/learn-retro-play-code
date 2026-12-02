--徴兵令
--Conscription
--Learn Retro edison version: can't be activated while you can't Special Summon (for example after Scapegoat that turn), per the Edison rulings archive.
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetCategory(CATEGORY_SPECIAL_SUMMON+CATEGORY_TOHAND+CATEGORY_SEARCH)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	e1:SetTarget(s.target)
	e1:SetOperation(s.operation)
	c:RegisterEffect(e1)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return Duel.GetFieldGroupCount(tp,0,LOCATION_DECK)~=0 and s.canss(e,tp) end
end
--any "can't Special Summon" lock on tp that would stop this card's own Special Summon (Scapegoat's lock is per card, so check its target)
function s.canss(e,tp)
	if not Duel.IsPlayerCanSpecialSummon(tp) then return false end
	local tc=Duel.GetDecktopGroup(1-tp,1):GetFirst()
	for _,te in ipairs({Duel.GetPlayerEffect(tp,EFFECT_CANNOT_SPECIAL_SUMMON)}) do
		local f=te:GetTarget()
		if not f or f(te,tc,tp,0,POS_FACEUP,tp,e) then return false end
	end
	return true
end
function s.operation(e,tp,eg,ep,ev,re,r,rp)
	Duel.ConfirmDecktop(1-tp,1)
	local g=Duel.GetDecktopGroup(1-tp,1)
	local tc=g:GetFirst()
	if not tc then return end
	if tc:IsSummonableCard() and tc:IsCanBeSpecialSummoned(e,0,tp,false,false) then
		Duel.DisableShuffleCheck()
		Duel.SpecialSummon(tc,0,tp,tp,false,false,POS_FACEUP)
	elseif tc:IsAbleToHand() then
		Duel.DisableShuffleCheck()
		Duel.SendtoHand(tc,nil,REASON_EFFECT)
		Duel.ShuffleHand(1-tp)
	else
		Duel.DisableShuffleCheck()
		Duel.SendtoGrave(tc,REASON_RULE)
	end
end